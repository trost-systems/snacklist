# frozen_string_literal: true

require "minitest/autorun"
require "minitest/mock"
require "spaceship"
require "google/apis/androidpublisher_v3"
require_relative "../public_store"

class PublicStoreTest < Minitest::Test
  Release = Struct.new(:state, :version_codes)
  Track = Struct.new(:releases)
  Row = Struct.new(:status, :version_codes, :release_notes)
  Build = Struct.new(:version)
  Version = Struct.new(:version_string, :app_version_state, :release_type, :build, :requests, :texts) do
    def id = "v5"
    def get_app_store_version_localizations = texts
    def get_build = build
    def create_app_store_version_release_request = self.requests += 1
  end
  Apple = Struct.new(:versions) do
    def id = "app"
    def get_app_store_versions(**) = versions
    def get_in_progress_review_submission(**) = nil
  end

  class GoogleClient
    attr_reader :calls
    attr_accessor :rows, :sha

    def initialize
      @calls = []
      @rows = [Row.new("completed", ["1701"])]
      @sha = "a" * 64
    end

    def tracks(track)
      raise "Not production" unless track == "production"

      [Track.new(rows)]
    end

    def client = self
    def current_package_name = "test"
    def current_edit = Struct.new(:id).new("edit")

    def list_edit_bundles(*)
      bundle = Struct.new(:version_code, :sha256).new(1702, sha)
      Struct.new(:bundles).new([bundle])
    end

    def update_track(track, object)
      release = object.releases.first
      calls << [track, release.status, release.version_codes, release.release_notes.map(&:language)]
    end

    def commit_edit(_package, _id, **options) = calls << options
    def validate_current_edit! = calls << :validate
    def abort_current_edit = calls << :abort
  end

  def setup
    @version = Version.new("1.0.5", "PENDING_DEVELOPER_RELEASE", "MANUAL", Build.new("1702"), 0)
    @live = Version.new("1.0.4", "READY_FOR_DISTRIBUTION", "MANUAL", Build.new("1701"), 0)
    @version.texts = [LocalText.new("en-US", "A fix"), LocalText.new("de-DE", "Ein Fix")]
    @client = GoogleClient.new
  end

  def apple(action = "inspect")
    PublicStore.apple(Apple.new([@version, @live]), version: "1.0.5", build: 1702, action: action,
                     notes: { "app_store" => { "de" => "Ein Fix", "en" => "A fix" } })
  end

  def play(state = nil, action = "inspect", extras: [], upload: nil, package: nil)
    releases = [Release.new("PUBLISHED", ["1701"])]
    releases << Release.new(state, ["1702"]) if state
    releases.concat(extras)
    notes = { "play" => { "de" => "Ein Fix", "en" => "A fix" } }
    PublicStore.play(@client, releases: releases, action: action, build: 1702, version: "1.0.5", notes: notes,
                     digest: "a" * 64, upload: upload, package: package)
  end

  class LaterInternal < GoogleClient
    API = Google::Apis::AndroidpublisherV3
    attr_accessor :bundles

    def initialize
      super
      @bundles = [API::Bundle.new(version_code: 1773, sha256: "b" * 64)]
    end

    def current_package_name = "com.snacklist.app"
    def list_edit_bundles(*) = Struct.new(:bundles).new(bundles)

    def list_generatedapks(*) = raise "Historical APKs cannot prove eligibility for a track update"
  end

  def upload_receipt
    { "run" => "617", "attempt" => "2", "build" => 1702, "aab" => "a" * 64, "sha" => "1" * 40,
      "identity" => "e" * 64, "newer" => { "build" => 1773, "aab" => "b" * 64 } }
  end

  def test_a_later_internal_build_never_changes_the_approved_version_code
    @client = LaterInternal.new
    original = upload_receipt
    row = original.except("newer").merge("status" => "approved", "phase" => "qualified", "playUpload" => original)
    proof = PlayUpload.receipt(row)
    assert_equal({ state: "blocked", reason: "missing-current-bundle", live_build: 1701 }, play(upload: proof))
    assert_raises(PlayUpload::Unavailable) { play(nil, "submit", upload: proof, package: Object.new) }
    assert_equal [:abort, :abort], @client.calls
    # A library draft can make the original bundle visible in a later edit.
    # Keep the newer internal build and promote only the exact restored one.
    @client.bundles << LaterInternal::API::Bundle.new(version_code: 1702, sha256: "a" * 64)
    assert_equal "absent", play(upload: proof)[:state]
    @client.calls.clear
    assert_equal "review", play(nil, "submit", upload: proof)[:state]
    assert_equal [["production", "completed", [1702], %w[de-DE en-US]], :validate,
                  { changes_in_review_behavior: "ERROR_IF_IN_REVIEW" }], @client.calls
    PlayUpload::FIELDS.each do |key|
      assert_raises(RuntimeError) { PlayUpload.receipt(row.merge(key => "changed")) }
    end
    retry_row = row.merge("phase" => "submit-play", "retryAllowed" => "submit-play")
    assert_equal proof, PlayUpload.receipt(retry_row)
    [{ "status" => "pending" }, { "pausedAt" => 1 }, { "phase" => "release-apple" },
     { "phase" => "submit-play" }, { "retryRequired" => true }].each do |change|
      assert_raises(RuntimeError) { PlayUpload.receipt(row.merge(change)) }
    end
  end

  def test_missing_duplicate_or_mismatched_uploads_never_fall_back_to_another_build
    @client = LaterInternal.new
    later = @client.bundles.first
    wrong = LaterInternal::API::Bundle.new(version_code: 1702, sha256: "c" * 64)
    assert_raises(RuntimeError) { play(nil, "submit") }
    [nil, [], [later, later], [later, wrong], [wrong, wrong],
     [LaterInternal::API::Bundle.new(version_code: 1773, sha256: "c" * 64)],
     [LaterInternal::API::Bundle.new(version_code: 1774, sha256: "b" * 64)]].each do |list|
      @client.bundles = list
      assert_raises(RuntimeError) { play(nil, "submit", upload: upload_receipt) }
    end
    assert_equal [:abort] * 8, @client.calls
  end

  def test_play_rechecks_the_current_bundle_inside_the_edit_before_staging_assets
    @client = LaterInternal.new
    @client.bundles << LaterInternal::API::Bundle.new(version_code: 1702, sha256: "a" * 64)
    assert_equal "absent", play(upload: upload_receipt)[:state]
    @client.bundles.pop
    assert_raises(PlayUpload::Unavailable) { play(nil, "submit", upload: upload_receipt, package: Object.new) }
    assert_equal [:abort, :abort], @client.calls
  end

  def test_a_rejected_track_update_abandons_the_entire_edit
    @client.stub(:update_track, ->(*) { raise "version code not found" }) do
      error = assert_raises(RuntimeError) { play(nil, "submit") }
      assert_equal "version code not found", error.message
    end
    assert_equal [:abort], @client.calls
  end

  def test_play_wait_reads_only_summaries_and_never_treats_reported_as_live
    options = { build: 1702, action: "inspect" }
    held = Release.new("APPROVED_NOT_PUBLISHED", ["1702"])
    published = Release.new("PUBLISHED", ["1702"])
    prior = Release.new("PUBLISHED", ["1701"])
    pauses = []
    attempts = [held, held, published]
    result = PublicStore.wait_for_play(options, pause: ->(s) { pauses << s }) { [prior, attempts.shift] }
    assert_equal({ state: "reported" }, result)
    assert_equal [10, 20], pauses
    pauses.clear
    result = PublicStore.wait_for_play(options, pause: ->(s) { pauses << s }) { [prior, held] }
    assert_equal({ state: "managed" }, result)
    assert_equal 240, pauses.sum
    assert_empty @client.calls
  end

  def test_play_wait_stops_on_conflicting_or_unavailable_data
    options = { build: 1702, action: "inspect" }
    held = Release.new("APPROVED_NOT_PUBLISHED", ["1702"])
    published = Release.new("PUBLISHED", ["1702"])
    [[], [held, published], [Release.new("IN_REVIEW", ["1702"])],
     [Release.new("PUBLISHED", ["1702", "1701"])], [Release.new("PUBLISHED", ["1701"])],
     [published, Release.new("APPROVED_NOT_PUBLISHED", ["1703"])],
     [published, Release.new("PUBLISHED", ["1703"])]].each do |rows|
      assert_raises(RuntimeError) { PublicStore.wait_for_play(options, pause: ->(_) { flunk }) { rows } }
    end
    assert_raises(IOError) { PublicStore.wait_for_play(options) { raise IOError } }
    assert_raises(RuntimeError) { PublicStore.wait_for_play(options.merge(action: "submit")) { flunk } }
  end

  LocalText = Struct.new(:locale, :whats_new) do
    def update(attributes:) = self.whats_new = attributes.fetch(:whatsNew)
  end
  DraftVersion = Struct.new(:id, :version_string, :app_version_state, :release_type, :build, :locales) do
    def get_build = build
    def get_app_store_version_localizations = locales
    def select_build(build_id:) = self.build = Struct.new(:id).new(build_id)
    def update(attributes:) = self.release_type = attributes.fetch(:releaseType)
  end
  Review = Struct.new(:id, :submitted, :version_id) do
    def add_app_store_version_to_review_items(app_store_version_id:) = self.version_id = app_store_version_id
    def submit_for_review = self.submitted = true
  end
  ReviewApp = Struct.new(:id, :version, :submission) do
    def get_ready_review_submission(platform:) = nil
    def create_review_submission(platform:) = submission
    def get_app_store_versions(**) = [version]
  end

  def with_draft_response(body, status: 200, &block)
    lookup = lambda do |app_store_version_id:|
      assert_equal "v5", app_store_version_id
      Spaceship::ConnectAPI::Response.new(status: status, body: body)
    end
    Spaceship::ConnectAPI.stub(:get_build, lookup, &block)
  end

  def test_inspection_accepts_an_explicitly_empty_draft_but_blocks_a_different_build
    @version.app_version_state = "PREPARE_FOR_SUBMISSION"
    with_draft_response({ "data" => nil }) do
      PublicStore.stub(:apple_build, :valid) { assert_equal "draft", apple[:state] }
    end
    data = { "type" => "builds", "id" => "b9", "attributes" => { "version" => "1703" } }
    with_draft_response({ "data" => data }) do
      assert_equal "another-build", apple[:reason]
    end
    assert_equal 0, @version.requests
  end

  def test_unknown_draft_responses_do_not_authorize_selection
    @version.app_version_state = "PREPARE_FOR_SUBMISSION"
    [nil, {}, { "data" => [] }, { "data" => nil, "errors" => [{}] },
     { "data" => { "type" => "builds", "id" => "b8" } }].each do |body|
      with_draft_response(body) { assert_raises(RuntimeError) { PublicStore.selected_build(@version) } }
    end
    with_draft_response({ "data" => nil }, status: 503) do
      assert_raises(RuntimeError) { PublicStore.selected_build(@version) }
    end
    @version.app_version_state = "IN_REVIEW"
    @version.build = nil
    assert_equal "missing-build", apple[:reason]
  end

  def test_inspection_reports_an_existing_manual_listing_without_submitting_or_attaching_a_build
    @version.app_version_state = "PREPARE_FOR_SUBMISSION"
    assets = Minitest::Mock.new
    assets.expect(:report_draft, nil)
    with_draft_response({ "data" => nil }) do
      PublicStore.stub(:apple_build, :valid) do
        AppleAssets.stub(:new, ->(*) { assets }) do
          result = PublicStore.apple(Apple.new([@version, @live]), version: "1.0.5", build: 1702,
                                     action: "inspect", notes: nil, package: :reviewed)
          assert_equal "draft", result[:state]
        end
      end
    end
    assets.verify
    assert_equal 0, @version.requests
  end

  def test_submit_selects_one_exact_processed_build_manual_release_and_verified_bilingual_text
    texts = { "app_store" => { "en" => "Fixed offline edits.", "de" => "Offline wieder da." } }
    locales = [LocalText.new("en-US"), LocalText.new("de-DE")]
    v = DraftVersion.new("v5", "1.0.5", "PREPARE_FOR_SUBMISSION", "AFTER_APPROVAL", nil, locales)
    review = Review.new("new")
    app = ReviewApp.new("app", v, review)
    target = Struct.new(:id, :version, :app_version, :processing_state, :expired)
                   .new("b8", "1702", "1.0.5", "VALID", false)
    item = Struct.new(:app_store_version).new(v)
    Spaceship::ConnectAPI::Build.stub(:all, [target]) do
      # On retry even an equal build number must not replace another build ID.
      other = { "type" => "builds", "id" => "b9", "attributes" => { "version" => "1702" } }
      with_draft_response({ "data" => other }) do
        error = assert_raises(RuntimeError) { PublicStore.submit_apple(app, v, "1.0.5", 1702, texts) }
        assert_equal "Refusing to replace another build", error.message
        assert_nil v.build
        assert_nil review.submitted
        assert_equal [nil, nil], locales.map(&:whats_new)
      end
      Spaceship::ConnectAPI::ReviewSubmissionItem.stub(:all, [item]) do
        with_draft_response({ "data" => nil }) do
          Spaceship::ConnectAPI.stub(:post_app_store_version, nil) do
            PublicStore.submit_apple(app, nil, "1.0.5", 1702, texts)
          end
        end
      end
    end
    assert review.submitted
    assert_equal "v5", review.version_id
    assert_equal "b8", v.get_build.id
    assert_equal "MANUAL", v.release_type
    assert_equal ["Fixed offline edits.", "Offline wieder da."], locales.map(&:whats_new)
    target.expired = true
    Spaceship::ConnectAPI::Build.stub(:all, [target]) do
      assert_raises(RuntimeError) { PublicStore.submit_apple(app, v, "1.0.5", 1702, texts) }
    end
  end

  def test_declines_to_qualify_an_expired_build_or_replaced_internal_bundle
    @version.app_version_state = "PREPARE_FOR_SUBMISSION"
    target = Struct.new(:id, :version, :app_version, :processing_state, :expired)
                   .new("b8", "1702", "1.0.5", "VALID", false)
    data = { "type" => "builds", "id" => "b8", "attributes" => { "version" => "1702" } }
    with_draft_response({ "data" => data }) do
      Spaceship::ConnectAPI::Build.stub(:all, [target]) do
        assert_equal "draft", apple[:state]
        target.expired = true
        assert_raises(RuntimeError) { apple }
      end
    end
    @client.sha = "b" * 64
    assert_raises(RuntimeError) { play }
    assert_equal [:abort], @client.calls
  end

  def test_inspection_is_read_only
    assert_equal "ready", apple[:state]
    assert_equal 0, @version.requests
    assert_equal "absent", play[:state]
    assert_equal [:abort], @client.calls
  end

  def test_a_blocked_write_or_unexpected_public_release_cannot_pass_silently
    %w[apple play].each do |platform|
      assert_nil PublicStore.check_result(platform, "inspect", state: "blocked")
      assert_nil PublicStore.check_result(platform, "submit", state: "review")
      %w[blocked absent draft live processing].each do |result|
        assert_raises(RuntimeError) { PublicStore.check_result(platform, "submit", state: result) }
      end
    end
    assert_nil PublicStore.check_result("apple", "submit", state: "ready")
    assert_nil PublicStore.check_result("play", "submit", state: "managed")
    assert_nil PublicStore.check_result("apple", "release", state: "live")
    assert_nil PublicStore.check_result("apple", "release", state: "processing")
    assert_raises(RuntimeError) { PublicStore.check_result("apple", "release", state: "ready") }
    assert_raises(RuntimeError) { PublicStore.check_result("play", "release", state: "live") }
  end

  def test_post_release_reads_never_request_or_repeat_a_store_write
    app = Apple.new([@version, @live])
    options = { version: "1.0.5", build: 1702, action: "inspect",
                notes: { "app_store" => { "de" => "Ein Fix", "en" => "A fix" } } }
    %w[submit release].each do |action|
      assert_raises(RuntimeError) { PublicStore.confirm_apple(app, options.merge(action: action)) }
    end
    waits = []
    next_read = lambda do |seconds|
      waits << seconds
      @version.app_version_state = waits.size == 1 ? "PROCESSING_FOR_DISTRIBUTION" : "READY_FOR_DISTRIBUTION"
    end
    assert_equal "live", PublicStore.confirm_apple(app, options, pause: next_read)[:state]
    assert_equal [10, 20], waits
    @version.app_version_state = "PROCESSING_FOR_DISTRIBUTION"
    waits.clear
    assert_equal "processing", PublicStore.confirm_apple(app, options, pause: ->(s) { waits << s })[:state]
    assert_equal 240, waits.sum
    @version.build = Build.new("9999")
    assert_equal "blocked", PublicStore.confirm_apple(app, options, pause: ->(_) { flunk })[:state]
    assert_equal 0, @version.requests
  end

  def test_release_applies_only_to_an_approved_manual_exact_build
    assert_equal "processing", apple("release")[:state]
    assert_equal 1, @version.requests
    @version.app_version_state = "PROCESSING_FOR_DISTRIBUTION"
    assert_equal "processing", apple("release")[:state]
    @version.app_version_state = "READY_FOR_DISTRIBUTION"
    assert_equal "live", apple("release")[:state]
    @version.build = Build.new("1703")
    assert_equal "blocked", apple("release")[:state]
    assert_equal 1, @version.requests
  end

  def test_review_and_rejection_are_not_replaced
    @version.app_version_state = "IN_REVIEW"
    assert_equal "review", apple("submit")[:state]
    @version.app_version_state = "REJECTED"
    assert_equal "blocked", apple("submit")[:state]
    @version.app_version_state = "PENDING_DEVELOPER_RELEASE"
    @version.release_type = "AFTER_APPROVAL"
    assert_equal "blocked", apple("release")[:state]
    assert_equal 0, @version.requests
    assert_equal "managed", play("APPROVED_NOT_PUBLISHED", "submit")[:state]
    assert_equal "review", play("IN_REVIEW", "submit")[:state]
    assert_equal "blocked", play("NOT_APPROVED", "submit")[:state]
    assert_equal [:abort, :abort, :abort], @client.calls
  end

  def test_mixed_codes_and_other_pending_releases_cannot_be_submitted_or_approved
    %w[IN_REVIEW APPROVED_NOT_PUBLISHED PUBLISHED].each do |state|
      [Release.new("IN_REVIEW", ["1703"]), Release.new("DRAFT", ["1700"]),
       Release.new(state, ["1702", "1699"]), Release.new(state, ["1702", "1702"]),
       Release.new("PUBLISHED", ["1703"]), Release.new("PUBLISHED", []),
       Release.new("PUBLISHED", ["01699"]), Release.new("PUBLISHED", nil)].each do |other|
        assert_equal "blocked", play(state, "submit", extras: [other])[:state]
        assert_equal "blocked", play(nil, "submit", extras: [other])[:state]
      end
      assert_equal "blocked", play(state, "submit", extras: [Release.new(state, ["1702"])])[:state]
    end
    assert_equal "blocked", play(nil, "submit", extras: [Release.new("PUBLISHED", ["1699"])] * 19)[:state]
    assert @client.calls.all? { |call| call == :abort }
  end

  def test_a_held_build_must_be_complete_and_match_the_notes_in_the_play_edit_when_visible
    texts = [Struct.new(:language, :text).new("de-DE", "Ein Fix"), Struct.new(:language, :text).new("en-US", "A fix")]
    @client.rows = [Row.new("completed", ["1702"], texts)]
    assert_equal "managed", play("APPROVED_NOT_PUBLISHED")[:state]
    assert_equal "review", play("IN_REVIEW")[:state]
    texts.first.text = "Changed"
    assert_equal "changed-release-notes", play("APPROVED_NOT_PUBLISHED")[:reason]
    @client.rows = [Row.new("halted", ["1702"], texts)]
    assert_equal "blocked", play("APPROVED_NOT_PUBLISHED")[:state]
    @client.rows = [Row.new("completed", %w[1701 1699])]
    assert_equal "blocked", play("IN_REVIEW")[:state]
    assert_equal "blocked", play(nil, "submit")[:state]
    assert @client.calls.all? { |call| call == :abort }
  end

  def test_published_including_halted_or_partial_does_not_count
    %w[halted inProgress draft].each do |status|
      @client.rows = [Row.new(status, ["1702"])]
      assert_equal "blocked", play("PUBLISHED")[:state]
    end
    texts = [Struct.new(:language, :text).new("de-DE", "Ein Fix"), Struct.new(:language, :text).new("en-US", "A fix")]
    @client.rows = [Row.new("completed", ["1702"], texts)]
    assert_equal "live", play("PUBLISHED")[:state]
    @client.rows.first.version_codes << "1699"
    assert_equal "blocked", play("PUBLISHED")[:state]
    @client.rows.first.version_codes.pop
    texts.first.text = "Edited in console"
    assert_equal "blocked", play("PUBLISHED")[:state]
    texts.clear
    assert_equal "blocked", play("PUBLISHED")[:state]
  end

  def test_a_later_metadata_change_stops_apple_release_and_verification
    @version.texts.first.whats_new = "Changed copy."
    assert_equal "blocked", apple("release")[:state]
    assert_equal 0, @version.requests
    @version.app_version_state = "READY_FOR_DISTRIBUTION"
    assert_equal "blocked", apple[:state]
  end

  def test_promotion_reuses_the_bundle_with_its_hash_and_review_interlock
    assert_equal "review", play(nil, "submit")[:state]
    assert_equal [["production", "completed", [1702], %w[de-DE en-US]], :validate,
                  { changes_in_review_behavior: "ERROR_IF_IN_REVIEW" }], @client.calls
    @client.calls.clear
    @client.sha = "b" * 64
    assert_raises(RuntimeError) { play(nil, "submit") }
    assert_equal [:abort], @client.calls
  end
end
