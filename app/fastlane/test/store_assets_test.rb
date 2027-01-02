# frozen_string_literal: true

require "minitest/autorun"
require "minitest/mock"
require "spaceship"
require "google/apis/androidpublisher_v3"
require_relative "../public_store"

class StoreAssetsTest < Minitest::Test
  API = Google::Apis::AndroidpublisherV3
  Plan = ListingPackage::PLAN
  Reply = Struct.new(:listings)
  Edit = Struct.new(:id)

  def package
    yield ListingPackage.new.verify!
  end

  def test_package_is_mandatory_only_for_exact_candidate_and_approved_bytes
    c = Plan.slice(*ListingPackage::TARGET).merge("listing" => Plan["sha256"])
    assert_equal Plan["sha256"], ListingPackage.for_submission(c).digest
    assert_nil ListingPackage.for_submission({ "version" => "1.0.9", "build" => 1757 })
    (ListingPackage::TARGET + ["listing"]).each do |key|
      assert_raises(RuntimeError) { ListingPackage.for_submission(c.merge(key => "changed")) }
    end
    assert_raises(RuntimeError) { ListingPackage.for_submission(c.except("listing")) }
    read = File.method(:binread)
    altered = ->(path) { path.end_with?("/en-US/title.txt") ? "Different title" : read.call(path) }
    File.stub(:binread, altered) do
      assert_raises(RuntimeError) { ListingPackage.for_submission(c) }
    end
  end

  def test_reads_real_files_in_the_correct_order
    files = []
    package do |p|
      %w[de-DE en-US].each do |locale|
        assert_equal 5, p.text("Apple", locale).size
        assert_equal 3, p.text("Play", locale).size
        assert_equal 13, p.media("Apple", locale).values.flatten.size
        assert_equal 20, p.media("Play", locale).values.flatten.size
        %w[Apple Play].each do |store|
          p.media(store, locale).each_value do |paths|
            files.concat(paths)
            next if paths.one?

            assert_equal (1..6).to_a, paths.map { |path| File.basename(path).to_i }
          end
        end
      end
      assert_equal 66, files.size
      assert_equal 65, files.uniq.size # Both languages share the approved Play icon.
      assert files.all? { |file| File.file?(file) }
    end
  end

  class Google
    attr_reader :calls, :rows, :images
    attr_accessor :damage

    def initialize
      @calls = []
      @rows = %w[de-DE en-US].map { |l| API::Listing.new(language: l, title: "prior") }
      @images = Hash.new { |hash, key| hash[key] = [] }
      @images[["en-US", "icon"]] << API::Image.new(sha256: "a" * 64)
    end

    def client = self
    def current_package_name = "com.snacklist.app"
    def current_edit = Edit.new("one")
    def list_edit_listings(*) = Reply.new(rows)
    def list_edit_images(_, _, lang, slot)
      list = images[[lang, slot]]
      API::ImagesListResponse.new(images: damage == :order ? list.reverse : list)
    end

    def update_edit_listing(_, edit, lang, row)
      calls << [:copy, edit]
      rows[rows.index { |r| r.language == lang }] = row
    end

    def deleteall_edit_image(_, edit, lang, slot)
      calls << [:delete, edit]
      images[[lang, slot]].clear
    end

    def upload_edit_image(_, edit, lang, slot, upload_source:, content_type:)
      raise unless content_type == "image/png"

      calls << [:upload, edit]
      image = API::Image.new(sha256: damage == :receipt ? "b" * 64 : Digest::SHA256.file(upload_source).hexdigest)
      images[[lang, slot]] << image
      API::ImagesUploadResponse.new(image: image)
    end

    def tracks(_) = [Struct.new(:releases).new([API::TrackRelease.new(status: "completed", version_codes: ["1748"])])]
    def list_edit_bundles(*) = Struct.new(:bundles).new([API::Bundle.new(version_code: 1756, sha256: "1" * 64)])
    def update_track(_, _) = calls << :track
    def validate_current_edit! = calls << :validate
    def commit_edit(_, edit, **options) = calls << [:commit, edit, options]
    def abort_current_edit = calls << :abort
  end

  def submit(client, p, action: "submit")
    release = Struct.new(:state, :version_codes).new("PUBLISHED", ["1748"])
    PublicStore.play(client, releases: [release], build: 1756, version: "1.0.8", action: action,
                     notes: { "play" => { "de" => "Neu", "en" => "New" } }, digest: "1" * 64, package: p)
  end

  def test_play_preflight_reads_listing_before_grant_and_always_aborts
    package do |p|
      c = Google.new
      assert_equal "absent", submit(c, p, action: "inspect")[:state]
      assert_equal [:abort], c.calls
      c.calls.clear
      c.images[["de-DE", "tvScreenshots"]] << API::Image.new(sha256: "a" * 64)
      assert_raises(RuntimeError) { submit(c, p, action: "inspect") }
      assert_equal [:abort], c.calls
      c.calls.clear
      c.stub(:list_edit_listings, ->(*) { raise "Listing access denied" }) do
        error = assert_raises(RuntimeError) { submit(c, p, action: "inspect") }
        assert_equal "Listing access denied", error.message
        assert_equal [:abort], c.calls
        assert_equal "absent", submit(c, nil, action: "inspect")[:state]
        assert_equal [:abort, :abort], c.calls
      end
    end
  end

  def test_a_newer_internal_bundle_cannot_replace_the_market_build
    package do |p|
      c = Google.new
      later = API::Bundle.new(version_code: 1779, sha256: "2" * 64)
      c.stub(:list_edit_bundles, Struct.new(:bundles).new([later])) do
        assert_equal "missing-current-bundle", submit(c, p, action: "inspect")[:reason]
        assert_raises(PlayUpload::Unavailable) { submit(c, p) }
        assert_equal [:abort, :abort], c.calls
      end
      c.calls.clear
      assert_equal "review", submit(c, p)[:state]
      assert_equal 40, c.calls.count([:upload, "one"])
      assert_equal 1, c.calls.count(:track)
    end
  end

  def test_play_uses_one_protected_edit_and_skips_identical_art
    package do |p|
      c = Google.new
      assert_equal "review", submit(c, p)[:state]
      assert_equal 40, c.calls.count([:upload, "one"])
      assert_equal 2, c.calls.count([:copy, "one"])
      assert_equal [:track, :validate, [:commit, "one", { changes_in_review_behavior: "ERROR_IF_IN_REVIEW" }]], c.calls.last(3)
      c.calls.clear
      PlayAssets.new(c, p).stage!
      assert_empty c.calls
    end
  end

  def test_play_aborts_on_drift_before_commit
    package do |p|
      %i[order receipt video extra tablet].each do |bad|
        c = Google.new
        c.damage = bad
        c.rows.last.video = "unexpected" if bad == :video
        c.rows << API::Listing.new(language: "fr-FR") if bad == :extra
        c.images[["de-DE", "tvScreenshots"]] << API::Image.new(sha256: "a" * 64) if bad == :tablet
        assert_raises(RuntimeError) { submit(c, p) }
        assert_equal :abort, c.calls.last
        refute_includes c.calls, :track
        assert_equal [:abort], c.calls if %i[extra video tablet].include?(bad)
      end
    end
  end

  def test_play_live_read_refuses_a_changed_icon_without_making_an_edit
    package do |p|
      c = Google.new
      PlayAssets.new(c, p).stage!
      c.calls.clear
      notes = { "de" => "Neu", "en" => "New" }
      texts = PublicStore::LOCALES.map { |lang, key| API::LocalizedText.new(language: lang, text: notes.fetch(key)) }
      track = API::TrackRelease.new(status: "completed", version_codes: ["1756"], release_notes: texts)
      release = Struct.new(:state, :version_codes).new("PUBLISHED", ["1756"])
      inspect = lambda do
        PublicStore.play(c, releases: [release], build: 1756, version: "1.0.8", action: "inspect",
                         notes: { "play" => notes }, package: p)
      end
      c.stub(:tracks, [API::Track.new(releases: [track])]) do
        assert_equal "live", inspect.call[:state]
        c.images.fetch(["de-DE", "icon"]).clear
        assert_raises(RuntimeError) { inspect.call }
        assert_equal %i[abort abort], c.calls
      end
    end
  end

  Media = Struct.new(:id, :source_file_checksum, :owner, :status, :preview_frame_time_code, :attributes, :updates, :reply) do
    def complete? = status == "COMPLETE"
    def asset_delivery_state = { "state" => status }
    def delete! = owner.delete(self)
    def update(attributes:)
      self.updates = updates.to_i + 1
      self.preview_frame_time_code = attributes.fetch(:previewFrameTimeCode)
    end

    def receipt
      { "sourceFileChecksum" => source_file_checksum, "assetDeliveryState" => asset_delivery_state,
        "videoUrl" => "ready", "previewFrameTimeCode" => preview_frame_time_code }.merge(attributes || {})
    end
  end

  Group = Struct.new(:slot, :items, :log) do
    def app_screenshots = items
    def app_previews = items
    def screenshot_display_type = slot
    def preview_type = slot

    def upload_screenshot(path:, wait_for_processing:)
      raise if wait_for_processing

      log << slot
      items << Media.new(path, Digest::MD5.file(path).hexdigest, items, "COMPLETE")
    end

    alias upload_preview upload_screenshot
  end

  Translation = Struct.new(:locale, :id, :sets, :log, :description, :keywords, :promotional_text, :name, :subtitle) do
    def get_app_screenshot_sets = sets.select { |s| s.slot.start_with?("APP_") }
    def get_app_preview_sets = sets - get_app_screenshot_sets

    def create_app_screenshot_set(attributes:)
      sets << Group.new(attributes.fetch(:screenshotDisplayType), [], log)
      sets.last
    end

    def create_app_preview_set(attributes:)
      sets << Group.new(attributes.fetch(:previewType), [], log)
      sets.last
    end

    def update(attributes:)
      log << attributes.keys
      attributes.each { |k, v| public_send("#{k}=", v) }
    end
  end

  StoreVersion = Struct.new(:id, :rows, :app_version_state, :release_type) do
    def get_app_info_localizations = rows
    def get_app_store_version_localizations = rows
    def state = app_version_state
  end

  App = Struct.new(:draft, :live) do
    def id = "6832756448"
    def bundle_id = "com.snacklist.app"
    def fetch_edit_app_info = draft
    def fetch_live_app_info = live
  end

  def version(name, log, state)
    rows = %w[en-US de-DE].map do |locale|
      items = []
      items << Media.new("#{name}-#{locale}-old", "a" * 32, items, "COMPLETE")
      Translation.new(locale, "#{name}-#{locale}", [Group.new("APP_IPHONE_67", items, log)], log, "old")
    end
    StoreVersion.new(name, rows, state, "MANUAL")
  end

  def apple
    log = []
    draft = version("draft", log, "PREPARE_FOR_SUBMISSION")
    live = version("live", log, "READY_FOR_DISTRIBUTION")
    read = lambda do |app_preview_id:|
      media = draft.rows.flat_map(&:get_app_preview_sets).flat_map(&:items).find { |m| m.id == app_preview_id }
      data = { "type" => "appPreviews", "id" => media.id, "attributes" => media.receipt }
      media.reply || Spaceship::ConnectAPI::Response.new(status: 200, body: { "data" => data })
    end
    Spaceship::ConnectAPI.stub(:get_app_preview, read) do
      package { |p| yield AppleAssets.new(App.new(draft, live), draft, p), draft, live, log }
    end
  end

  def test_draft_report_is_read_only_even_when_the_approved_poster_is_missing
    apple do |assets, draft, live, log|
      assert_includes capture_io { assets.report_draft }.first, "en-US IPHONE_67 0/1 files"
      assert_empty log
      assets.stage!(live, pause: ->(_) {})
      log.clear
      preview = draft.rows.first.get_app_preview_sets.first.items.first
      preview.preview_frame_time_code = nil
      draft.rows.last.sets.first.items[2].status = "PROCESSING"
      output = capture_io { assets.report_draft }.first
      assert_includes output, "de-DE APP_IPHONE_67 #3 PROCESSING"
      assert_includes output, "en-US IPHONE_67 poster timecode pending"
      assert_nil preview.preview_frame_time_code
      assert_equal 1, preview.updates
      assert_empty log
    end
  end

  def test_modern_video_and_poster_processing_are_independent_and_never_repeat_uploads
    apple do |assets, draft, live, log|
      assets.stage!(live, pause: ->(_) {})
      log.clear
      # A separate protected job resumes after the prior upload.
      assets = AppleAssets.new(App.new(draft, live), draft, ListingPackage.new.verify!)
      preview = draft.rows.first.get_app_preview_sets.first.items.first
      preview.status = nil
      preview.preview_frame_time_code = nil
      video = { "state" => "PROCESSING" }
      poster = { "state" => "PROCESSING" }
      preview.attributes = { "videoUrl" => nil, "videoDeliveryState" => video, "previewFrameImage" => { "state" => poster } }
      assert_includes assert_raises(RuntimeError) { assets.verify! }.message, "video PROCESSING"
      video["state"] = "COMPLETE"
      error = assert_raises(RuntimeError) { assets.stage!(live, pause: ->(_) {}) }
      assert_includes error.message, "en-US IPHONE_67 poster PROCESSING"
      assert_equal 2, preview.updates
      poster["state"] = "COMPLETE"
      assets.stage!(live, pause: ->(_) { flunk })
      assets.verify!
      assert_includes capture_io { assets.report_draft }.first, "all approved text and media match"
      assert_equal 2, preview.updates
      assert_empty log
      poster["state"] = "FAILED"
      assert_raises(RuntimeError) { assets.verify! }
      poster["state"] = "COMPLETE"
      video["state"] = "FAILED"
      assert_raises(RuntimeError) { assets.verify! }
    end
  end

  def test_a_matching_video_shared_with_the_live_version_cannot_have_its_poster_changed
    apple do |assets, draft, live, log|
      assets.stage!(live, pause: ->(_) {})
      log.clear
      group = draft.rows.first.get_app_preview_sets.first
      live.rows.first.sets << group
      preview = group.items.first
      preview.preview_frame_time_code = nil
      retry_job = AppleAssets.new(App.new(draft, live), draft, ListingPackage.new.verify!)
      error = assert_raises(RuntimeError) { retry_job.stage!(live, pause: ->(_) { flunk }) }
      assert_includes error.message, "shared App Store poster"
      assert_nil preview.preview_frame_time_code
      assert_empty log
    end
  end

  def test_preview_fails_closed_on_a_changed_or_unreadable_direct_receipt
    apple do |assets, draft, live, log|
      assets.stage!(live, pause: ->(_) {})
      log.clear
      preview = draft.rows.first.get_app_preview_sets.first.items.first
      [{ "sourceFileChecksum" => "b" * 32 }, { "videoDeliveryState" => nil }, { "videoUrl" => nil },
       { "previewFrameImage" => {} }, { "previewFrameTimeCode" => "00:00:02:21" },
       { "videoDeliveryState" => { "state" => "COMPLETE" } },
       { "videoDeliveryState" => { "state" => "untrusted-string" } }].each do |attrs|
        preview.attributes = attrs
        error = assert_raises(RuntimeError) { assets.verify! }
        refute_includes error.message, "untrusted-string"
      end
      preview.attributes = {}
      data = { "id" => preview.id, "type" => "appPreviews", "attributes" => preview.receipt }
      [[403, { "data" => data }], [200, { "data" => data, "errors" => [] }],
       [200, { "data" => data.merge("id" => "another") }], [200, {}]].each do |status, body|
        preview.reply = Spaceship::ConnectAPI::Response.new(status: status, body: body)
        assert_raises(RuntimeError) { assets.verify! }
      end
      assert_equal 1, preview.updates
      assert_empty log
    end
  end

  def test_apple_replaces_only_the_draft_and_reads_back_copy_video_poster_and_order
    apple do |assets, draft, live, log|
      assets.stage!(live, pause: ->(_) {})
      assert_equal 24, log.count { |entry| entry.to_s.start_with?("APP_") }
      assert_equal 2, log.count("IPHONE_67")
      assert_equal ["old", "old"], live.rows.map(&:description)
      assert_equal [1, 1], live.rows.map { |r| r.sets.first.items.size }
      assert_equal ["00:00:06:21"] * 2, draft.rows.map { |row| row.get_app_preview_sets.first.items.first.preview_frame_time_code }
      log.clear
      draft.app_version_state = "DEVELOPER_REJECTED"
      assets.verify!
      assets.stage!(live, pause: ->(_) { flunk })
      assert_empty log

      draft.rows.first.sets.first.items.reverse!
      assert_raises(RuntimeError) { assets.verify! }
      draft.rows.first.sets.first.items.reverse!
      draft.rows.last.description = "edited elsewhere"
      assert_raises(RuntimeError) { assets.verify! }
    end
  end

  def test_apple_preflights_both_locales_before_changing_anything
    %i[copy other_assets extra_locale shared_id state release extra_set].each do |bad|
      apple do |assets, draft, live, log|
        case bad
        when :copy then draft.rows.last.name = "another edit"
        when :other_assets then draft.rows.last.sets.first.items.first.source_file_checksum = "b" * 32
        when :extra_locale then draft.rows << Translation.new("fr-FR")
        when :shared_id then draft.rows.last.sets.first.items.first.id = live.rows.last.sets.first.items.first.id
        when :state then draft.app_version_state = "IN_REVIEW"
        when :release then draft.release_type = "AFTER_APPROVAL"
        when :extra_set then draft.rows.last.sets << Group.new("APP_IPHONE_65", [Object.new], log)
        end
        assert_raises(RuntimeError) { assets.stage!(live, pause: ->(_) { flunk }) }
        assert_empty log
        assert_equal 1, draft.rows.first.sets.first.items.size
      end
    end
  end

  def test_apple_verifies_the_held_then_live_version_instead_of_the_next_draft
    apple do |assets, draft, live, log|
      assets.stage!(live, pause: ->(_) {})
      log.clear
      draft.app_version_state = "PENDING_DEVELOPER_RELEASE"
      info = StoreVersion.new("approved", draft.rows.map(&:dup), "PENDING_RELEASE")
      rows = [live, version("new", log, "PREPARE_FOR_SUBMISSION"), info]
      response = Struct.new(:to_models).new(rows)
      Spaceship::ConnectAPI.stub(:get_app_infos, response) do
        assets.verify!
        rows << info.dup
        assert_raises(RuntimeError) { assets.verify! }
        rows.pop
        info.app_version_state = draft.app_version_state = "READY_FOR_DISTRIBUTION"
        live.app_version_state = "REPLACED_WITH_NEW_INFO"
        assets.verify!
        info.rows.first.subtitle = "different"
        assert_raises(RuntimeError) { assets.verify! }
        assert_empty log
      end
    end
  end

  def test_apple_recovers_a_partial_draft_without_deleting_the_accepted_prefix
    apple do |assets, draft, live, log|
      assets.stage!(live, pause: ->(_) {})
      items = draft.rows.last.sets.first.items
      items.pop(2)
      prefix = items.dup
      log.clear
      assets.stage!(live, pause: ->(_) { flunk })
      assert_equal prefix, items.first(4)
      assert_equal ["APP_IPHONE_67", "APP_IPHONE_67"], log
      items.first.status = "FAILED"
      assert_raises(RuntimeError) { assets.verify! }
      items.first.status = "PROCESSING"
      polls = 0
      assert_raises(RuntimeError) { assets.stage!(live, pause: ->(_) { polls += 1 }) }
      assert_equal 7, polls
    end
  end
end
