# frozen_string_literal: true

require "minitest/autorun"
require "tempfile"
require "google/apis/androidpublisher_v3"
require_relative "../store_release"

class StoreReleaseTest < Minitest::Test
  class Play
    attr_reader :calls
    attr_accessor :reject, :wrong_digest, :wrong_build

    def initialize
      @calls = []
    end

    def current_package_name = "example"
    def current_edit = Struct.new(:id).new("edit1")
    def client = self

    def upload_edit_bundle(package, edit, upload_source:, content_type:)
      raise "Wrong upload" unless package == "example" && edit == "edit1" && content_type == "application/octet-stream"

      digest = Digest::SHA256.file(upload_source).hexdigest
      Google::Apis::AndroidpublisherV3::Bundle.new(
        version_code: wrong_build ? 1702 : 1701, sha256: wrong_digest ? "0" * 64 : digest.upcase
      )
    end

    def validate_current_edit! = calls << :validate
    def abort_current_edit = calls << :abort

    def update_track(track, obj)
      calls << [track, obj.releases.first.status, obj.releases.first.version_codes]
    end

    def commit_edit(package, edit, changes_in_review_behavior:)
      calls << [package, edit, changes_in_review_behavior]
      raise "already under review" if reject
    end
  end

  # Exercise the pinned client's decoding, including the absent releases
  # field on an empty track. The planner must discard this exact edit.
  class Inventory < Play
    attr_accessor :rows, :read_failure, :delete_failure

    def initialize
      super
      @rows = [
        { track: "beta" },
        { track: "alpha", releases: [{ status: "draft", versionCodes: ["1756"] },
                                     { status: "completed", versionCodes: ["1478"] }] },
        { track: "internal", releases: [{ status: "completed", versionCodes: ["1779"] }] },
        { track: "production", releases: [{ status: "inProgress", versionCodes: %w[1756 1748] }] }
      ]
    end

    def list_edit_tracks(package, edit, fields:)
      calls << [:tracks, package, edit, fields]
      raise "missing read" if read_failure

      Google::Apis::AndroidpublisherV3::TracksListResponse.from_json(JSON.generate(tracks: rows))
    end

    def abort_current_edit
      super
      raise "cleanup failed" if delete_failure
    end
  end

  def test_plan_uses_one_tracks_read_with_empty_beta_and_all_drafts_then_discards
    client = Inventory.new
    snapshot = StoreRelease.play_snapshot(client)
    assert_equal [["draft", [1756]], ["completed", [1478]]], snapshot.fetch("alpha").map(&:values)
    assert_equal [{ state: "completed", builds: [1779] }], snapshot.fetch("internal")
    assert_equal [{ state: "inProgress", builds: [1756, 1748] }], snapshot.fetch("production")
    assert_equal [], snapshot.fetch("beta")
    assert_equal [[:tracks, "example", "edit1", "tracks(track,releases(status,versionCodes))"], :abort], client.calls
  end

  def test_bad_inventory_never_allocates_or_leaves_an_edit_open
    [
      ->(c) { c.read_failure = true },
      ->(c) { c.rows = nil },
      ->(c) { c.rows.shift },
      ->(c) { c.rows << c.rows.first },
      ->(c) { c.rows.last[:releases].first.delete(:status) },
      ->(c) { c.rows.last[:releases].first.delete(:versionCodes) },
      ->(c) { c.rows.last[:releases].first[:versionCodes] = [] },
      ->(c) { c.rows.last[:releases].first[:versionCodes] = %w[1756 1785.5] }
    ].each do |break_inventory|
      client = Inventory.new
      break_inventory.call(client)
      assert_raises(RuntimeError) { StoreRelease.play_snapshot(client) }
      assert_equal [:tracks, :abort], client.calls.map { |call| Array(call).first }
    end
    client = Inventory.new
    client.delete_failure = true
    assert_equal "cleanup failed", assert_raises(RuntimeError) { StoreRelease.play_snapshot(client) }.message
    assert_equal :abort, client.calls.last
  end

  def test_inventory_includes_active_ios_uploads_before_an_app_store_version_exists
    app = Object.new
    def app.get_app_store_versions(filter:, includes:)
      raise "Unexpected platform" unless filter == { platform: "IOS" } && includes.nil?

      [Struct.new(:version_string, :app_version_state).new("1.0.4", "READY_FOR_DISTRIBUTION")]
    end
    build = Struct.new(:app_version, :platform, :processing_state, :expired)
    uploads = [
      build.new("1.0.5", "IOS", "VALID", false), build.new("1.0.5", "IOS", "VALID", false),
      build.new("1.0.6", "IOS", "PROCESSING", false), build.new("2.0.0", "IOS", "INVALID", false),
      build.new("3.0.0", "IOS", "VALID", true), build.new("4.0.0", "MAC_OS", "VALID", false)
    ]
    assert_equal [{ version: "1.0.4", state: "READY_FOR_DISTRIBUTION" },
                  { version: "1.0.5", state: "TESTFLIGHT" }, { version: "1.0.6", state: "TESTFLIGHT" }],
                 StoreRelease.versions(app, uploads)
  end

  def test_permanent_errors_are_not_retried
    ["Invalid Pre-Release Train", "altool: ERROR: (90186)", "CFBundleShortVersionString is invalid"].each do |msg|
      assert StoreRelease.permanent_upload_error?(msg)
    end
    refute StoreRelease.permanent_upload_error?("502 Gateway unavailable")
  end

  def upload(client, upload: true)
    Tempfile.create(["signed", ".aab"]) do |file|
      file.write("bundle contents")
      file.close
      StoreRelease.upload_internal(client, path: file.path, build: "1701", status: "completed", upload: upload)
    end
  end

  def test_a_different_upload_receipt_never_updates_a_track
    client = Play.new
    client.wrong_digest = true
    assert_match(/digest/, assert_raises(RuntimeError) { upload(client) }.message)
    assert_equal [:abort], client.calls
  end

  def test_commit_is_conditional_on_no_review
    client = Play.new
    upload(client)
    assert_equal [["internal", "completed", [1701]], :validate, ["example", "edit1", "ERROR_IF_IN_REVIEW"]], client.calls
  end

  def test_mismatch_and_dry_run_never_commit
    client = Play.new
    client.wrong_build = true
    assert_match(/versionCode/, assert_raises(RuntimeError) { upload(client) }.message)
    assert_equal [:abort], client.calls
    client = Play.new
    upload(client, upload: false)
    assert_equal [["internal", "completed", [1701]], :validate, :abort], client.calls
  end

  def test_does_not_retry_google_with_weaker_guarantees
    client = Play.new
    client.reject = true
    assert_raises(RuntimeError) { upload(client) }
    assert_equal [["example", "edit1", "ERROR_IF_IN_REVIEW"], :abort], client.calls.last(2)
  end
end
