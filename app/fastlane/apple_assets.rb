# frozen_string_literal: true

require_relative "listing_package"

# Only edit a newly selected, manual-release draft. Compare the whole draft
# with the live version before modifying even the first localization. Apple
# applies each request separately, so a failed run may leave a partial draft.
class AppleAssets
  EDITABLE = %w[PREPARE_FOR_SUBMISSION READY_FOR_REVIEW DEVELOPER_REJECTED REJECTED METADATA_REJECTED].freeze
  PREVIEW = "IPHONE_67"
  POSTER = ListingPackage::POSTER
  INFO = %i[name subtitle].freeze
  STATES = %w[AWAITING_UPLOAD UPLOAD_COMPLETE PROCESSING COMPLETE FAILED].freeze

  def initialize(app, version, package)
    raise "Wrong App Store app" unless app.id.to_s == "6832756448" && app.bundle_id == "com.snacklist.app"

    @app = app
    @version = version
    @package = package
    @poster_requested = {}
  end

  def stage!(live, pause: ->(seconds) { sleep(seconds) })
    raise "Expected a distinct editable App Store draft" unless @version.id != live.id &&
      EDITABLE.include?(@version.app_version_state || @version.app_store_state) && @version.release_type == "MANUAL"

    current = inventory(@version, matching_info)
    baseline = inventory(live, @app.fetch_live_app_info)
    live_previews = baseline.values.flat_map { |row| assets(row[:sets][PREVIEW], PREVIEW).map(&:id) }
    changes = []
    ListingPackage::LOCALES.each do |locale|
      row = current.fetch(locale)
      previous = baseline.fetch(locale)
      fields = @package.text("Apple", locale)
      { info: fields.slice(*INFO), version: fields.except(*INFO) }.each do |key, attrs|
        target = row.fetch(key)
        raise "App Information is not an editable draft" if key == :info && target.id == previous.fetch(key).id &&
                                                         attrs.any? { |field, value| target.public_send(field) != value }
        update = attrs.reject do |field, value|
          old = target.public_send(field)
          unless [value, previous.fetch(key).public_send(field)].include?(old)
            raise "Another change is staged in #{locale} #{field}"
          end
          old == value
        end
        changes << -> { target.update(attributes: update) } unless update.empty?
      end

      @package.media("Apple", locale).each do |slot, files|
        set = row[:sets][slot]
        actual = assets(set, slot)
        before = assets(previous[:sets][slot], slot)
        checks = checksums(files)
        existing = actual.map(&:source_file_checksum)
        next if existing == checks

        inherited = existing == before.map(&:source_file_checksum)
        partial = existing == checks.first(existing.length)
        unless (inherited || partial) && actual.all?(&:complete?) &&
               existing.all? { |sum| sum.to_s.match?(/\A[0-9a-f]{32}\z/) } &&
               (actual.map(&:id) & before.map(&:id)).empty?
          raise "Inspect unexpected draft assets for #{locale} #{slot}"
        end

        changes << lambda do
          actual.each(&:delete!) unless partial
          upload(row.fetch(:version), slot, set, files.drop(partial ? actual.length : 0))
        end
      end
    end
    changes.each(&:call)
    # Start all uploads before polling. Never re-send a write after a timeout.
    pending = []
    [0, 4, 8, 12, 20, 30, 30, 30].each do |delay|
      pause.call(delay) if delay.positive?
      pending = check_listing(live_previews: live_previews)
      return if pending.empty?
    end
    raise "Apple is still processing the listing (#{pending.join(', ')}). Inspect the draft before retrying"
  end

  # A draft can still contain the old listing, or only an uploaded prefix.
  # Report differences without modifying or certifying it. stage! separately
  # checks every inherited asset against the live version before any writes.
  def report_draft
    pending = check_listing(report: true)
    puts "App Store draft listing: #{pending.empty? ? 'all approved text and media match' : pending.join(', ')}"
  end

  def verify!
    pending = check_listing
    raise "App Store listing or processing state changed: #{pending.join(', ')}" unless pending.empty?
  end

  private

  # fetch_edit_app_info excludes held and public versions. Never substitute
  # the next editable draft for the listing which Apple actually accepted.
  def matching_info
    state = @version.app_version_state || @version.app_store_state
    return @app.fetch_edit_app_info if EDITABLE.include?(state) && state != "READY_FOR_REVIEW"

    states = case state
             when "READY_FOR_REVIEW" then %w[READY_FOR_REVIEW PREPARE_FOR_SUBMISSION]
             when "PENDING_DEVELOPER_RELEASE" then %w[PENDING_RELEASE ACCEPTED]
             when "READY_FOR_DISTRIBUTION", "READY_FOR_SALE" then %w[READY_FOR_DISTRIBUTION]
             else raise "Unexpected App Store listing state"
             end
    rows = Spaceship::ConnectAPI.get_app_infos(app_id: @app.id).to_models
    matching = rows.select { |info| states.include?(info.state) }
    # App Information may be unchanged for a new app version.
    matching = rows.select { |info| info.state == "READY_FOR_DISTRIBUTION" } if matching.empty?
    raise "Ambiguous App Store information" unless matching.one?

    matching.first
  end

  def by_locale(rows)
    raise "App Store listing languages changed" unless rows.map(&:locale).sort == ListingPackage::LOCALES

    rows.to_h { |row| [row.locale, row] }
  end

  def inventory(version, info)
    raise "Cannot read the matching App Information" unless info

    names = by_locale(info.get_app_info_localizations)
    versions = by_locale(version.get_app_store_version_localizations)
    versions.to_h do |locale, translation|
      sets = {}
      collect = lambda do |slot, set|
        raise "Duplicate App Store media set" if sets.key?(slot)
        if !@package.media("Apple", locale).key?(slot) && !assets(set, slot).empty?
          raise "Check overridden Apple media for #{locale} #{slot}"
        end
        sets[slot] = set
      end
      translation.get_app_screenshot_sets.each { |set| collect.call(set.screenshot_display_type, set) }
      translation.get_app_preview_sets.each { |set| collect.call(set.preview_type, set) }
      [locale, { info: names.fetch(locale), version: translation, sets: sets }]
    end
  end

  def assets(set, slot)
    return [] unless set

    items = slot.start_with?("APP_") ? set.app_screenshots : set.app_previews
    raise "Missing App Store asset relationship" unless items.is_a?(Array)

    items
  end

  def upload(translation, slot, set, paths)
    if slot == PREVIEW
      set ||= translation.create_app_preview_set(attributes: { previewType: slot })
      set.upload_preview(path: paths.fetch(0), wait_for_processing: false)
    else
      set ||= translation.create_app_screenshot_set(attributes: { screenshotDisplayType: slot })
      paths.each { |path| set.upload_screenshot(path: path, wait_for_processing: false) }
    end
  end

  # App Store Connect reports MD5 for the bytes Fastlane uploaded. Approval
  # and archive validation use SHA-256 independently of this transport receipt.
  def checksums(files) = files.map { |path| Digest::MD5.file(path).hexdigest }

  # Fastlane's included preview model only exposes deprecated assetDeliveryState.
  # Fetch the individual resource to distinguish the video from its poster.
  # Never log a store response, signed media URL, asset ID or untrusted error.
  def preview_attributes(item)
    raise "Missing App Store preview identity" unless item.id.is_a?(String) && !item.id.empty?

    response = Spaceship::ConnectAPI.get_app_preview(app_preview_id: item.id)
    body = response&.body
    data = body["data"] if body.is_a?(Hash)
    unless response&.status == 200 && data.is_a?(Hash) && !body.key?("errors") && !body.key?("error") &&
           data["type"] == "appPreviews" && data["id"] == item.id && data["attributes"].is_a?(Hash)
      raise "Cannot verify the App Store preview"
    end
    data.fetch("attributes")
  end

  def delivery(state)
    value = state["state"] if state.is_a?(Hash)
    STATES.include?(value) ? value : "UNKNOWN"
  end

  def preview_pending(item, label, live_previews)
    attrs = preview_attributes(item)
    legacy = delivery(attrs["assetDeliveryState"])
    video = attrs.key?("videoDeliveryState") ? delivery(attrs["videoDeliveryState"]) : legacy
    image = attrs["previewFrameImage"]
    poster = delivery(image["state"]) if image.is_a?(Hash)
    raise "App Store video rejected for #{label}" if [legacy, video].include?("FAILED")
    raise "App Store poster rejected for #{label}" if poster == "FAILED"
    return "video #{video}" unless video == "COMPLETE"
    return "video URL pending" if !attrs.key?("videoDeliveryState") && attrs["videoUrl"].to_s.empty?
    raise "App Store preview changed for #{label}" unless attrs["sourceFileChecksum"] == item.source_file_checksum

    timecode = attrs["previewFrameTimeCode"]
    if timecode != POSTER
      if live_previews && !@poster_requested[item.id]
        raise "Cannot change a shared App Store poster for #{label}" if live_previews.include?(item.id)

        item.update(attributes: { previewFrameTimeCode: POSTER })
        @poster_requested[item.id] = true
      end
      return "poster timecode #{timecode} differs" if timecode.to_s.match?(/\A\d\d:\d\d:\d\d[:.]\d{2,3}\z/)

      return "poster timecode pending"
    end
    if (attrs.key?("previewFrameImage") || attrs.key?("videoDeliveryState")) && poster != "COMPLETE"
      return "poster #{poster || 'UNKNOWN'}"
    end

    nil
  end

  def check_listing(live_previews: nil, report: false)
    rows = inventory(@version, matching_info)
    pending = []
    rows.each do |locale, row|
      @package.text("Apple", locale).each do |key, value|
        target = row.fetch(INFO.include?(key) ? :info : :version)
        next if target.public_send(key) == value

        raise "App Store copy mismatch for #{locale} #{key}" unless report

        pending << "#{locale} #{key} differs"
      end
      @package.media("Apple", locale).each do |slot, files|
        label = "#{locale} #{slot}"
        items = assets(row[:sets][slot], slot)
        states = items.map { |item| delivery(item.asset_delivery_state) }
        failed = states.index("FAILED")
        raise "App Store asset rejected for #{label} ##{failed + 1}" if failed
        if items.size != files.size
          pending << "#{label} #{items.size}/#{files.size} files"
          next
        end
        if slot != PREVIEW && states.any? { |s| s != "COMPLETE" }
          states.each_with_index { |s, i| pending << "#{label} ##{i + 1} #{s}" unless s == "COMPLETE" }
          next
        end
        if items.map(&:source_file_checksum) != checksums(files)
          raise "App Store file or order mismatch for #{label}" unless report

          pending << "#{label} bytes or order differ"
          next
        end
        next unless slot == PREVIEW

        reason = preview_pending(items.fetch(0), label, live_previews)
        pending << "#{label} #{reason}" if reason
      end
    end
    pending
  end
end
