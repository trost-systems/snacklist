# frozen_string_literal: true

require_relative "store_release"
require_relative "apple_assets"
require_relative "play_assets"
require_relative "play_upload"

# No build, upload, automatic selection of the latest build, or cancellation
# of a submission here. A fresh read before each action makes a retry safe
# when the first API call succeeded but the runner lost its response.
module PublicStore
  module_function

  APPLE_LIVE = %w[READY_FOR_DISTRIBUTION READY_FOR_SALE].freeze
  REVIEW = %w[WAITING_FOR_REVIEW IN_REVIEW ACCEPTED].freeze
  RELEASING = %w[PENDING_APPLE_RELEASE PROCESSING_FOR_DISTRIBUTION PROCESSING_FOR_APP_STORE].freeze
  DRAFT = %w[PREPARE_FOR_SUBMISSION READY_FOR_REVIEW].freeze
  LOCALES = { "de-DE" => "de", "en-US" => "en" }.freeze

  def inputs(play: false)
    candidate = JSON.parse(File.read(ENV.fetch("CANDIDATE_FILE")))
    action = ENV.fetch("STORE_ACTION", "inspect")
    version = candidate.fetch("version")
    build = candidate.fetch("build")
    raise "Invalid version" unless version.match?(/\A[0-9]+\.[0-9]+\.[0-9]+\z/)
    raise "Invalid build" unless build.is_a?(Integer) && build.between?(1, 2_100_000_000)
    unless action == "inspect"
      raise "Publication has no matching grant" unless ENV.fetch("PUBLICATION_GRANT") == candidate.fetch("identity")
      raise "Invalid grant" unless candidate.fetch("identity").match?(/\A[0-9a-f]{64}\z/)
    end
    package = ListingPackage.for_submission(candidate) if action == "submit" || candidate.key?("listing")
    options = { version: version, build: build, action: action, notes: candidate["store"], digest: candidate["aab"], package: package }
    options[:upload] = PlayUpload.receipt(candidate) if play
    options
  end

  def text(notes, store, lang)
    note = notes.fetch(store).fetch(lang)
    limit = store == "play" ? 500 : 4000
    raise "Missing or oversized #{store} #{lang} notes" unless note.is_a?(String) && note.strip.length.between?(1, limit)

    note.strip
  end

  # Compare exactly what the owner saw. A separate console edit after a
  # review submission must pause the remaining stores and web deployment.
  def verified_notes?(notes, store, rows)
    return false unless notes && rows.length == LOCALES.size

    actual = rows.to_h { |row| yield(row) }
    actual == LOCALES.transform_values { |lang| text(notes, store, lang) }
  end

  def apple_state(v)
    v.app_version_state || v.app_store_state
  end

  # A new draft has a successful build relationship with explicit data: null.
  # Spaceship's get_build model helper raises "No data" before we can tell
  # that apart from a malformed response. Only a draft can be unassigned.
  def selected_build(version)
    return version.get_build unless DRAFT.include?(apple_state(version))

    response = Spaceship::ConnectAPI.get_build(app_store_version_id: version.id)
    body = response&.body
    unless response&.status == 200 && body.is_a?(Hash) && body.key?("data") && !body.key?("errors") && !body.key?("error")
      raise "Cannot verify the build on this App Store draft"
    end
    data = body.fetch("data")
    return nil if data.nil?

    unless data.is_a?(Hash) && data["type"] == "builds" && data["id"].is_a?(String) && !data["id"].empty? &&
           data["attributes"].is_a?(Hash) && data.dig("attributes", "version").to_s.match?(/\A[0-9]+\z/)
      raise "Invalid build on this App Store draft"
    end
    response.to_models.fetch(0)
  end

  def apple(app, build:, version:, action:, notes:, digest: nil, package: nil)
    raise "Unknown Apple operation" unless %w[inspect submit release].include?(action)

    versions = app.get_app_store_versions(filter: { platform: "IOS" }, includes: nil)
    live = versions.select { |v| APPLE_LIVE.include?(apple_state(v)) }.max_by { |v| Gem::Version.new(v.version_string) }
    raise "App Store has no verifiable public version" unless live

    v = versions.find { |row| row.version_string == version }
    state = v ? apple_state(v) : "ABSENT"
    selected = v && selected_build(v)
    installed = (v == live ? selected : live.get_build)
    raise "App Store live build is unknown" unless installed
    current = { live: live.version_string, live_build: Integer(installed.version.to_s, 10) }
    return current.merge(state: "blocked", reason: "another-build") if selected && selected.version.to_s != build.to_s
    return current.merge(state: "blocked", reason: "superseded") if Gem::Version.new(live.version_string) > Gem::Version.new(version)
    if state != "ABSENT" && !DRAFT.include?(state)
      return current.merge(state: "blocked", reason: "missing-build") unless selected
      unless verified_notes?(notes, "app_store", v.get_app_store_version_localizations) { |l| [l.locale, l.whats_new] }
        return current.merge(state: "blocked", reason: "changed-release-notes")
      end
      if APPLE_LIVE.include?(state) && v == live
        AppleAssets.new(app, v, package).verify! if package
        return current.merge(state: "live")
      end
      return current.merge(state: "processing") if RELEASING.include?(state)
      return current.merge(state: "blocked", reason: "automatic-release") unless v.release_type == "MANUAL"
      return current.merge(state: "review") if REVIEW.include?(state)
      return current.merge(state: "blocked", reason: state) unless state == "PENDING_DEVELOPER_RELEASE"

      AppleAssets.new(app, v, package).verify! if package
      if action == "release"
        v.create_app_store_version_release_request
        return current.merge(state: "processing")
      end
      return current.merge(state: "ready")
    end

    return current.merge(state: "blocked", reason: "busy") if app.get_in_progress_review_submission(platform: "IOS")
    other = versions.any? { |x| x != v && (DRAFT + REVIEW + RELEASING + ["PENDING_DEVELOPER_RELEASE"]).include?(apple_state(x)) }
    return current.merge(state: "blocked", reason: "another-version") if other
    if action == "inspect"
      # Validate even before the initial approval request. The owner should
      # never be asked to approve a missing or unprocessed TestFlight build.
      apple_build(app, version, build)
      AppleAssets.new(app, v, package).report_draft if package && state == "PREPARE_FOR_SUBMISSION" && v.release_type == "MANUAL"
      return current.merge(state: "draft")
    end
    raise "Apple has not approved this build" if action != "submit"

    submit_apple(app, v, version, build, notes, live: live, package: package)
    current.merge(state: "review")
  end

  # A non-raising store read can still report a conflicting update.
  # An inspection carries that finding to the guard. A rejected write
  # must fail the job without printing store output or repeating the edit.
  def check_result(platform, action, result)
    return if action == "inspect"

    allowed = {
      %w[apple submit] => %w[review ready],
      %w[apple release] => %w[processing live],
      %w[play submit] => %w[review managed]
    }
    return if allowed.fetch([platform, action], []).include?(result[:state])

    raise "Unexpected store response. Check the release before retrying."
  end

  # After a successful release request it can take a little time for
  # App Store Connect to show the public version. Only repeat reads.
  def confirm_apple(app, options, pause: ->(seconds) { sleep(seconds) })
    raise "Expected a read-only check" unless options.fetch(:action) == "inspect"

    result = apple(app, **options)
    [10, 20, 30, 45, 60, 75].each do |seconds|
      break unless %w[processing ready].include?(result[:state])

      pause.call(seconds)
      result = apple(app, **options)
    end
    result
  end

  def review_items(submission)
    Spaceship::ConnectAPI::ReviewSubmissionItem.all(review_submission_id: submission.id, includes: "appStoreVersion")
  end

  def apple_build(app, version, build)
    builds = Spaceship::ConnectAPI::Build.all(app_id: app.id, version: version, build_number: build.to_s, platform: "IOS")
    target = builds.first
    unless builds.length == 1 && target.app_version == version && target.version.to_s == build.to_s &&
           target.processing_state == "VALID" && !target.expired
      raise "Missing, expired, ambiguous or invalid TestFlight build"
    end
    target
  end

  def submit_apple(app, version_row, version, build, notes, live: nil, package: nil)
    texts = LOCALES.transform_values { |lang| text(notes, "app_store", lang) }
    target = apple_build(app, version, build)
    submission = app.get_ready_review_submission(platform: "IOS")
    existing = submission ? review_items(submission) : []
    if existing.any? && !(existing.length == 1 && version_row && existing.first.app_store_version&.id == version_row.id)
      raise "Another item is staged for review"
    end
    unless version_row
      # Never use ensure_version! here. It can rename an unrelated editable version.
      Spaceship::ConnectAPI.post_app_store_version(app_id: app.id, attributes: {
        platform: "IOS", versionString: version, releaseType: "MANUAL"
      })
      version_row = app.get_app_store_versions(filter: { platform: "IOS" }, includes: nil).find { |v| v.version_string == version }
    end
    raise "Version missing or no longer editable" unless version_row && DRAFT.include?(apple_state(version_row))
    selected = selected_build(version_row)
    raise "Refusing to replace another build" if selected && selected.id != target.id
    if existing.empty?
      version_row.update(attributes: { releaseType: "MANUAL" }) unless version_row.release_type == "MANUAL"
      if package
        fresh = app.get_app_store_versions(filter: { platform: "IOS" }, includes: nil).find { |v| v.id == version_row.id }
        raise "App Store draft changed" unless fresh && fresh.version_string == version && selected_build(fresh)&.id == selected&.id

        AppleAssets.new(app, fresh, package).stage!(live)
      end
      locales = version_row.get_app_store_version_localizations
      raise "Localizations need review" unless locales.map(&:locale).sort == texts.keys.sort

      locales.each { |l| l.update(attributes: { whatsNew: texts.fetch(l.locale) }) }
      version_row.select_build(build_id: target.id) unless selected
    end
    verified = app.get_app_store_versions(filter: { platform: "IOS" }, includes: nil).find { |v| v.id == version_row.id }
    unless verified && verified.release_type == "MANUAL" && verified.get_build&.id == target.id &&
           verified_notes?(notes, "app_store", verified.get_app_store_version_localizations) { |l| [l.locale, l.whats_new] }
      raise "Apple metadata or selected build changed"
    end
    AppleAssets.new(app, verified, package).verify! if package
    submission ||= app.create_review_submission(platform: "IOS")
    submission.add_app_store_version_to_review_items(app_store_version_id: verified.id) if existing.empty?
    items = review_items(submission)
    raise "Submission scope changed" unless items.length == 1 && items.first.app_store_version&.id == verified.id

    submission.submit_for_review
  end

  # A release summary is for a track, not a single version code. A second
  # active artifact or a different unpublished release must stop approval,
  # even when the expected code appears in an otherwise positive summary.
  def matching_releases?(releases, build)
    return false unless releases.length.between?(1, 19)

    releases.all? do |release|
      codes = release.version_codes
      next false unless codes.is_a?(Array) && !codes.empty?

      codes == [build.to_s] || (release.state == "PUBLISHED" && codes.all? do |code|
        code.is_a?(String) && code.match?(/\A[1-9]\d{0,9}\z/) && Integer(code, 10) < build
      end)
    end
  end

  # Poll only the production release summaries. PUBLISHED can still mean
  # partial or halted. It wakes a separate full inspection and grants nothing.
  def wait_for_play(options, pause: ->(seconds) { sleep(seconds) })
    raise "Expected a read-only check" unless options.fetch(:action) == "inspect"

    build = options.fetch(:build)
    [0, 10, 20, 30, 30, 30, 30, 30, 30, 30].each do |seconds|
      pause.call(seconds) if seconds.positive?
      releases = yield
      raise "Unexpected Play releases" unless matching_releases?(releases, build)

      targets = releases.select { |release| release.version_codes == [build.to_s] }
      raise "Expected one Play release" unless targets.length == 1
      return { state: "reported" } if targets.first.state == "PUBLISHED"
      raise "Play is no longer holding the approved build" unless targets.first.state == "APPROVED_NOT_PUBLISHED"
    end
    { state: "managed" }
  end

  def play(client, releases:, build:, version:, action:, notes:, digest: nil, package: nil, upload: nil)
    raise "Unknown Play operation" unless %w[inspect submit].include?(action)
    tracks = client.tracks("production")
    unless tracks.length == 1 && matching_releases?(releases, build)
      return { state: "blocked", reason: "ambiguous-track", live_build: nil }
    end
    production = tracks.first
    rows = Array(production&.releases)
    candidate = releases.select { |r| r.version_codes.include?(build.to_s) }
    full = rows.select { |r| r.status == "completed" }
    published = releases.select { |r| r.state == "PUBLISHED" }.flat_map(&:version_codes)
    live = full.flat_map { |r| Array(r.version_codes).map(&:to_s) }.intersection(published)
    current = { live_build: live.map { |n| Integer(n, 10) }.max }
    if candidate.any?
      return current.merge(state: "blocked", reason: "ambiguous-release") unless candidate.length == 1

      if %w[IN_REVIEW APPROVED_NOT_PUBLISHED].include?(candidate.first.state)
        # A Play edit may still expose the previous completed production
        # build. If the edit shows the candidate, compare both notes now.
        versions = Array(full.first&.version_codes).map(&:to_s)
        unless rows.length == 1 && versions.length == 1 &&
               (versions == [build.to_s] || versions == live)
          return current.merge(state: "blocked", reason: "partial-or-halted")
        end
        if versions == [build.to_s] &&
           !verified_notes?(notes, "play", Array(full.first.release_notes)) { |l| [l.language, l.text] }
          return current.merge(state: "blocked", reason: "changed-release-notes")
        end
      end

      case candidate.first.state
      when "IN_REVIEW" then return current.merge(state: "review")
      when "APPROVED_NOT_PUBLISHED" then return current.merge(state: "managed")
      when "PUBLISHED"
        if live == [build.to_s] && rows.length == 1 && candidate.first.version_codes == [build.to_s] &&
           Array(rows.first.version_codes).map(&:to_s) == [build.to_s]
          unless verified_notes?(notes, "play", Array(rows.first.release_notes)) { |l| [l.language, l.text] }
            return current.merge(state: "blocked", reason: "changed-release-notes")
          end
          PlayAssets.new(client, package).verify! if package
          return current.merge(state: "live")
        end
        return current.merge(state: "blocked", reason: "partial-or-halted")
      else return current.merge(state: "blocked", reason: candidate.first.state)
      end
    end
    unless live.length == 1 && current[:live_build] < build && rows.length == 1 &&
           Array(full.first&.version_codes).map(&:to_s) == live &&
           releases.all? { |r| r.state == "PUBLISHED" }
      return current.merge(state: "blocked", reason: "busy-or-superseded")
    end
    # Verify the internal AAB before showing a release in the inbox and
    # repeat the check inside the same edit used for the Play promotion.
    PlayUpload.verify!(client, build, digest, upload)
    if action == "inspect"
      PlayAssets.new(client, package).preflight! if package
      return current.merge(state: "absent")
    end

    api = Google::Apis::AndroidpublisherV3
    texts = LOCALES.map { |locale, lang| api::LocalizedText.new(language: locale, text: text(notes, "play", lang)) }
    target = api::TrackRelease.new(name: "#{version} (#{build})", status: "completed", version_codes: [build], release_notes: texts)
    PlayAssets.new(client, package).stage! if package
    client.update_track("production", api::Track.new(track: "production", releases: [target]))
    client.validate_current_edit!
    StoreRelease.commit(client)
    committed = true
    current.merge(state: "review")
  rescue PlayUpload::Unavailable => e
    raise unless action == "inspect"

    puts e.message
    current.merge(state: "blocked", reason: "missing-current-bundle")
  ensure
    client.abort_current_edit unless committed
  end
end
