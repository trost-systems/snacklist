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

  def apple(action = "inspect", iap_ids: [])
    PublicStore.apple(Apple.new([@version, @live]), version: "1.0.5", build: 1702, action: action,
                     notes: { "app_store" => { "de" => "Ein Fix", "en" => "A fix" } }, iap_ids: iap_ids)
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
  ReviewApp = Struct.new(:id, :version, :submission, :live, :ready) do
    def get_ready_review_submission(platform:) = ready ? submission : nil
    def get_in_progress_review_submission(platform:) = nil
    def create_review_submission(platform:) = submission
    def get_app_store_versions(**) = [version, live].compact
  end

  def with_draft_response(body, status: 200, id: "v5", &block)
    lookup = lambda do |app_store_version_id:|
      assert_equal id, app_store_version_id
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

  def test_reuses_only_the_withdrawn_ios_version_and_replaces_its_build
    @live.version_string = "1.0.9"
    old = Struct.new(:id, :version).new("old", "1803")
    draft = DraftVersion.new("v10", "1.0.10", "DEVELOPER_REJECTED", "AFTER_APPROVAL", old,
                             [LocalText.new("en-US"), LocalText.new("de-DE")])
    review = Review.new("new")
    app = ReviewApp.new("app", draft, review, @live)
    options = { version: "1.0.11", build: 1839, notes: { "app_store" => { "en" => "A fix", "de" => "Ein Fix" } } }
    target = Struct.new(:id, :version).new("new-build", "1839")
    client = Minitest::Mock.new
    client.expect(:patch, nil) do |path, body|
      assert_equal "v1/appStoreVersions/v10", path
      data = body.fetch(:data)
      assert_equal "appStoreVersions", data.fetch(:type)
      assert_equal draft.id, data.fetch(:id)
      assert_equal({ versionString: "1.0.11", releaseType: "MANUAL" }, data.fetch(:attributes))
      assert_equal({ type: "builds", id: target.id }, data.dig(:relationships, :build, :data))
      draft.version_string, draft.release_type, draft.build = "1.0.11", "MANUAL", target
    end
    items = Spaceship::ConnectAPI::Response.new(status: 200, body: page(review_item("appStoreVersion", draft.id)))
    PublicStore.stub(:apple_build, target) do
      assert_equal "draft", PublicStore.apple(app, **options, action: "inspect")[:state]
      assert_equal "1.0.10", draft.version_string
      assert_equal old, draft.build
      data = { "type" => "builds", "id" => target.id, "attributes" => { "version" => target.version } }
      Spaceship::ConnectAPI.stub(:tunes_request_client, client) do
        with_draft_response({ "data" => data }, id: draft.id) do
          Spaceship::ConnectAPI.stub(:get_review_submission_items, items) do
            assert_equal "review", PublicStore.apple(app, **options, action: "submit")[:state]
          end
        end
      end
    end
    client.verify
    assert_equal "v10", review.version_id
    assert review.submitted
    assert_equal ["A fix", "Ein Fix"], draft.locales.map(&:whats_new)
    assert_equal "1.0.9", @live.version_string
  end

  def test_staged_version_resumes_listing_and_notes_after_rename
    draft = DraftVersion.new("v10", "1.0.10", "READY_FOR_REVIEW", "MANUAL", Build.new("1803"),
                             [LocalText.new("en-US"), LocalText.new("de-DE")])
    review = Review.new("ready")
    app = ReviewApp.new("app", draft, review, @live, true)
    package = Object.new
    options = { version: "1.0.11", build: 1839, action: "submit", package: package, iap_ids: [],
                notes: { "app_store" => { "en" => "A fix", "de" => "Ein Fix" } } }
    target = Struct.new(:id, :version, :app_version, :processing_state, :expired).new("b11", "1839", "1.0.11", "VALID", false)
    client = Minitest::Mock.new
    client.expect(:patch, nil) do |path, body|
      assert_equal "v1/appStoreVersions/v10", path
      assert_equal target.id, body.dig(:data, :relationships, :build, :data, :id)
      draft.version_string = body.dig(:data, :attributes, :versionString)
      draft.build = target
    end
    assets = Minitest::Mock.new
    assets.expect(:stage!, nil) { |_| raise "listing interrupted" }
    assets.expect(:stage!, nil, [@live])
    assets.expect(:verify!, nil)
    listing = lambda do |actual_app, row, actual_package|
      assert_same app, actual_app
      assert_same draft, row
      assert_same package, actual_package
      assets
    end
    items = Spaceship::ConnectAPI::Response.new(status: 200, body: page(review_item("appStoreVersion", draft.id)))
    data = { "type" => "builds", "id" => target.id, "attributes" => { "version" => target.version } }
    Spaceship::ConnectAPI::Build.stub(:all, [target]) do
      Spaceship::ConnectAPI.stub(:tunes_request_client, client) do
        Spaceship::ConnectAPI.stub(:get_review_submission_items, items) do
          with_draft_response({ "data" => data }, id: draft.id) do
            AppleAssets.stub(:new, listing) do
              error = assert_raises(RuntimeError) { PublicStore.apple(app, **options) }
              assert_equal "listing interrupted", error.message
              assert_equal "1.0.11", draft.version_string
              refute review.submitted
              assert_equal [nil, nil], draft.locales.map(&:whats_new)
              assert_equal "review", PublicStore.apple(app, **options)[:state]
            end
          end
        end
      end
    end
    client.verify
    assets.verify
    assert_equal ["A fix", "Ein Fix"], draft.locales.map(&:whats_new)
    assert_nil review.version_id
    assert review.submitted
  end

  def test_absent_version_rejects_ambiguous_or_noneditable_open_versions
    options = { version: "1.0.11", build: 1839, action: "submit", notes: {} }
    draft = DraftVersion.new("v10", "1.0.10", "DEVELOPER_REJECTED")
    app = Apple.new([@live, @version, draft])
    assert_equal "another-version", PublicStore.apple(app, **options)[:reason]
    @version.app_version_state = "PREPARE_FOR_SUBMISSION"
    error = assert_raises(RuntimeError) { PublicStore.apple(app, **options) }
    assert_match(/Multiple editable/, error.message)
    draft.app_version_state = "IN_REVIEW"
    assert_equal "another-version", PublicStore.apple(Apple.new([@live, draft]), **options)[:reason]
  end

  def test_submit_selects_one_exact_processed_build_manual_release_and_verified_bilingual_text
    texts = { "app_store" => { "en" => "Fixed offline edits.", "de" => "Offline wieder da." } }
    locales = [LocalText.new("en-US"), LocalText.new("de-DE")]
    v = DraftVersion.new("v5", "1.0.5", "PREPARE_FOR_SUBMISSION", "AFTER_APPROVAL", nil, locales)
    review = Review.new("new")
    app = ReviewApp.new("app", v, review)
    target = Struct.new(:id, :version, :app_version, :processing_state, :expired)
                   .new("b8", "1702", "1.0.5", "VALID", false)
    items = Spaceship::ConnectAPI::Response.new(status: 200, body: page(review_item("appStoreVersion", v.id)))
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
      Spaceship::ConnectAPI.stub(:get_review_submission_items, items) do
        with_draft_response({ "data" => nil }) do
          app.live = @live
          app.version = nil
          create = lambda do |app_id:, attributes:|
            assert_equal app.id, app_id
            assert_equal({ platform: "IOS", versionString: "1.0.5", releaseType: "MANUAL" }, attributes)
            app.version = v
          end
          Spaceship::ConnectAPI.stub(:post_app_store_version, create) do
            PublicStore.apple(app, version: "1.0.5", build: 1702, notes: texts, action: "submit")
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

  MONTHLY = "3c419966-b5d6-42aa-b981-fc64fc252bd4"
  YEARLY = "2e262e8c-3936-4ae2-9bea-115122b99ecb"
  APPROVED = "49e8af11-bd6e-4c47-b516-33e123f29c5f"
  BOTH = "subscription:6854010581,subscription:6832759834"
  TEST_BUILD = 999999

  def publication_inputs(ids, action: "submit", play: false)
    notes = { "app_store" => { "en" => "A fix", "de" => "Ein Fix" } }
    candidate = { version: "1.0.10", build: TEST_BUILD, identity: "a" * 64, store: notes }
    env = { "CANDIDATE_FILE" => "candidate.json" }
    env.merge!("STORE_ACTION" => action, "PUBLICATION_GRANT" => candidate[:identity]) unless action == "inspect"
    env["IAP_IDS"] = ids if ids
    ENV.stub(:fetch, env.method(:fetch)) do
      File.stub(:read, JSON.generate(candidate)) { PublicStore.inputs(play: play) }
    end
  end

  def test_only_apple_inspection_and_submit_validate_the_optional_allowlist
    %w[inspect submit].each do |action|
      [nil, ""].each { |ids| assert_empty publication_inputs(ids, action: action).fetch(:iap_ids) }
      ["123", "other:123", "subscription:", "iap:0", "iap:01", "iap:-1", "iap:1/versions", "iap:1,",
       "subscription:1, iap:2", "subscription:1,,iap:2", "subscription:1,subscription:1", "subscription:1,iap:1",
       "iap:1@", "iap:1@v1@v2", "iap:1@v 1", "subscription:1@v1,subscription:1@v2", "iap:1,subscription:1@v1"].each do |ids|
        assert_raises(RuntimeError, ids) { publication_inputs(ids, action: action) }
      end
      refute publication_inputs("invalid", action: action, play: true).key?(:iap_ids)
    end
    refute publication_inputs("invalid", action: "release").key?(:iap_ids)
  end

  # Keep the real Tunes parameter builder and Spaceship pagination. Replace
  # only the HTTP calls so a wrong path, include or JSON body fails the test.
  class ReviewClient < Spaceship::ConnectAPI::APIClient
    attr_reader :posts, :submission_states

    def initialize(pages, items)
      @pages = pages
      @items = items
      @posts = []
    end

    def get(path, params = nil)
      if path == "v1/reviewSubmissions/new/items"
        raise "Missing includes" unless params == { include: "appStoreVersion,subscriptionVersion,inAppPurchaseVersion" }

        body = @items.shift
      else
        if path == "v1/apps/app/reviewSubmissions"
          raise "Missing version" unless params[:include] == "appStoreVersionForReview"
          raise "Wrong platform" unless params.dig(:filter, :platform) == "IOS"

          @submission_states = params.dig(:filter, :state)
        end
        body = @pages.fetch(path)
        body = body.shift if body.is_a?(Array)
        body = body.call if body.respond_to?(:call)
      end
      # Spaceship returns nil for an empty HTTP 200, including {}.
      handle_response(Faraday::Response.new(status: 200, body: body))
    end

    def post(path, body, tries:)
      raise "Unexpected review write" unless path == "v1/reviewSubmissionItems" && tries == 1

      posts << JSON.parse(body.to_json)
    end
  end

  def review_item(name, id, state: "READY_FOR_REVIEW")
    { "type" => "reviewSubmissionItems", "id" => "item-#{id}", "attributes" => { "state" => state },
      "relationships" => { name => { "data" => { "type" => "#{name}s", "id" => id } } } }
  end

  def purchase_row(id, version, state, type: "subscriptionVersions")
    { "type" => type, "id" => id, "attributes" => { "version" => version, "state" => state } }
  end

  def page(*rows)
    { "data" => rows, "links" => { "self" => "current" } }
  end

  def subscription_pages
    { "v1/subscriptions/6854010581/versions" => page(purchase_row(MONTHLY, 1, "PREPARE_FOR_SUBMISSION")),
      "v1/subscriptions/6832759834/versions" => page(purchase_row(APPROVED, 1, "APPROVED"),
                                                     purchase_row(YEARLY, 2, "PREPARE_FOR_SUBMISSION")) }
  end

  def with_review_client(pages, items, &block)
    @tunes = ReviewClient.new(pages, items)
    client = Spaceship::ConnectAPI::Client.new
    client.tunes_request_client = @tunes
    Spaceship::ConnectAPI.stub(:client, client, &block)
  end

  def submit_review(ids, final:, staged: nil, pages: subscription_pages)
    @review = Review.new("new")
    items = [staged, final].compact.map { |data| data.is_a?(Array) ? page(*data) : data }
    target = Struct.new(:id, :version, :app_version, :processing_state, :expired).new("b8", TEST_BUILD.to_s, "1.0.10", "VALID", false)
    app_staged = staged && items.first.fetch("data").any? do |item|
      item.dig("relationships", "appStoreVersion", "data", "id") == "v10"
    end
    selected = { "type" => "builds", "id" => "b8", "attributes" => { "version" => TEST_BUILD.to_s } } if app_staged
    locales = app_staged ? @version.texts : [LocalText.new("en-US"), LocalText.new("de-DE")]
    @draft = DraftVersion.new("v10", "1.0.10", "PREPARE_FOR_SUBMISSION", "MANUAL", app_staged ? target : nil, locales)
    app = ReviewApp.new("app", @draft, @review, @live, !staged.nil?)
    options = publication_inputs(ids)
    with_review_client(pages, items) do
      Spaceship::ConnectAPI::Build.stub(:all, [target]) do
        with_draft_response({ "data" => selected }, id: @draft.id) { PublicStore.apple(app, **options) }
      end
    end
  end

  def expected_post(item)
    submission = { "data" => { "type" => "reviewSubmissions", "id" => "new" } }
    { "data" => { "type" => "reviewSubmissionItems",
                  "relationships" => item.fetch("relationships").merge("reviewSubmission" => submission) } }
  end

  def test_empty_allowlist_reuses_only_the_staged_app_without_purchase_reads_or_writes
    app = review_item("appStoreVersion", "v10")
    submit_review("", staged: [app.except("attributes")], final: [app.merge("attributes" => {})], pages: {})
    assert @review.submitted
    assert_nil @review.version_id
    assert_empty @tunes.posts
  end

  def test_empty_allowlist_counts_removed_purchases_at_staging_and_before_submit
    app = review_item("appStoreVersion", "v10")
    removed = review_item("subscriptionVersion", APPROVED, state: "REMOVED")
    error = assert_raises(RuntimeError) { submit_review("", staged: [app, removed], final: [app], pages: {}) }
    assert_equal "Another item is staged for review", error.message
    refute @review.submitted
    error = assert_raises(RuntimeError) { submit_review("", staged: [app], final: [app, removed], pages: {}) }
    assert_equal "Submission scope changed", error.message
    refute @review.submitted
  end

  def test_submits_only_the_monthly_and_yearly_drafts_with_the_app
    monthly = review_item("subscriptionVersion", MONTHLY)
    yearly = review_item("subscriptionVersion", YEARLY)
    app = review_item("appStoreVersion", "v10")
    removed = review_item("subscriptionVersion", APPROVED, state: "REMOVED")
    result = submit_review(BOTH, staged: [removed], final: [yearly, removed, app, monthly])
    assert_equal "review", result[:state]
    assert @review.submitted
    assert_equal "v10", @review.version_id
    assert_equal [expected_post(monthly), expected_post(yearly)], @tunes.posts
  end

  def test_staged_subscription_alone_does_not_skip_app_setup_or_include_yearly
    monthly = review_item("subscriptionVersion", MONTHLY)
    submit_review("subscription:6854010581", staged: [monthly], final: [monthly, review_item("appStoreVersion", "v10")])
    assert @review.submitted
    assert_equal "v10", @review.version_id
    assert_equal "b8", @draft.build.id
    assert_empty @tunes.posts
  end

  def test_retry_reuses_staged_app_and_subscription_and_adds_only_missing_iap
    pages = subscription_pages
    draft = purchase_row("p1", 1, "READY_FOR_REVIEW", type: "inAppPurchaseVersions")
    pages["v2/inAppPurchases/123/versions"] = page(draft)
    staged = [review_item("appStoreVersion", "v10"), review_item("subscriptionVersion", MONTHLY)]
    purchase = review_item("inAppPurchaseVersion", "p1")
    submit_review("subscription:6854010581,iap:123", staged: staged, final: staged + [purchase], pages: pages)
    assert @review.submitted
    assert_nil @review.version_id
    assert_equal [expected_post(purchase)], @tunes.posts
  end

  def test_both_purchase_kinds_must_match_their_pinned_drafts_before_writes_and_on_revalidation
    app = review_item("appStoreVersion", "v10")
    items = [app, review_item("subscriptionVersion", MONTHLY), review_item("inAppPurchaseVersion", "p1")]
    path = "v2/inAppPurchases/123/versions"
    draft = page(purchase_row("p1", 1, "READY_FOR_REVIEW", type: "inAppPurchaseVersions"))
    pages = subscription_pages.merge(path => draft)
    ids = "subscription:6854010581@#{MONTHLY},iap:123@p1"
    submit_review(ids, final: items, pages: pages)
    assert @review.submitted

    [ids.sub(MONTHLY, YEARLY), ids.sub("p1", "p2")].each do |wrong|
      error = assert_raises(RuntimeError) { submit_review(wrong, final: items, pages: pages) }
      assert_match(/pinned version/, error.message)
      assert_nil @draft.build
      assert_empty @tunes.posts
      refute @review.submitted
    end

    replacement = page(purchase_row("p2", 2, "READY_FOR_REVIEW", type: "inAppPurchaseVersions"))
    pages[path] = [draft, replacement]
    error = assert_raises(RuntimeError) { submit_review(ids, final: items, pages: pages) }
    assert_match(/pinned version/, error.message)
    refute @review.submitted
  end

  def test_inspection_and_submit_retries_require_one_matching_submission_and_exact_active_scope
    removed = review_item("subscriptionVersion", YEARLY, state: "REMOVED")
    path = "v1/apps/app/reviewSubmissions"
    purchase_path = "v1/subscriptions/6854010581/versions"
    cases = [
      ["WAITING_FOR_REVIEW", "WAITING_FOR_REVIEW", "WAITING_FOR_REVIEW", "review"],
      ["IN_REVIEW", "IN_REVIEW", "IN_REVIEW", "review"],
      ["ACCEPTED", "IN_REVIEW", "ACCEPTED", "review"],
      ["PENDING_DEVELOPER_RELEASE", "COMPLETING", "ACCEPTED", "ready"],
      ["PENDING_DEVELOPER_RELEASE", "COMPLETE", "APPROVED", "ready"],
      ["PENDING_APPLE_RELEASE", "COMPLETE", "APPROVED", "processing"],
      ["PROCESSING_FOR_DISTRIBUTION", "COMPLETE", "APPROVED", "processing"],
      ["PROCESSING_FOR_APP_STORE", "COMPLETE", "APPROVED", "processing"],
      ["READY_FOR_DISTRIBUTION", "COMPLETE", "APPROVED", "live"],
      ["READY_FOR_SALE", "COMPLETE", "APPROVED", "live"]
    ]
    cases.product(%w[inspect submit]).each do |(state, review_state, purchase_state, result), action|
      @version.app_version_state = state
      item_state = result == "review" ? "READY_FOR_REVIEW" : purchase_state
      app = review_item("appStoreVersion", @version.id, state: item_state)
      monthly = review_item("subscriptionVersion", MONTHLY, state: item_state)
      submission = { "type" => "reviewSubmissions", "id" => "new",
                     "attributes" => { "state" => review_state, "platform" => "IOS" },
                     "relationships" => { "appStoreVersionForReview" => app.dig("relationships", "appStoreVersion") } }
      purchase = purchase_row(MONTHLY, 1, purchase_state)
      pages = { path => page(submission), purchase_path => page(purchase) }
      valid = page(monthly, removed, app).merge("included" => [purchase])
      filter = result == "review" ? "WAITING_FOR_REVIEW,IN_REVIEW" : "COMPLETING,COMPLETE"
      ids = publication_inputs("subscription:6854010581", action: action).fetch(:iap_ids)
      pinned = publication_inputs("subscription:6854010581@#{MONTHLY}", action: action).fetch(:iap_ids)
      [ids, pinned].each do |allowlist|
        with_review_client(pages, [valid]) { assert_equal result, apple(action, iap_ids: allowlist)[:state] }
        assert_equal filter, @tunes.submission_states
        assert_empty @tunes.posts
        wrong = review_item("subscriptionVersion", YEARLY)
        [page(app), page(monthly), page(app, wrong), page(app, monthly, review_item("appEvent", "other")),
         page(app, monthly, monthly.merge("id" => "duplicate"))].each do |items|
          with_review_client(pages, [items]) do
            error = assert_raises(RuntimeError) { apple(action, iap_ids: allowlist) }
            assert_equal "Submission scope changed", error.message
          end
        end
      end
      wrong_pin = publication_inputs("subscription:6854010581@#{YEARLY}", action: action).fetch(:iap_ids)
      with_review_client(pages, [valid]) do
        error = assert_raises(RuntimeError) { apple(action, iap_ids: wrong_pin) }
        assert_match(/pinned version/, error.message)
      end
      if review_state == "COMPLETE"
        pending = page(purchase_row(MONTHLY, 1, "IN_REVIEW"))
        with_review_client(pages.merge(purchase_path => pending), [valid]) do
          error = assert_raises(RuntimeError) { apple(action, iap_ids: pinned) }
          assert_equal "Expected one submitted version for subscription:6854010581", error.message
        end
      end
      link = review_item("appStoreVersion", "other").dig("relationships", "appStoreVersion")
      other = submission.merge("relationships" => { "appStoreVersionForReview" => link })
      unresolved = submission.merge("attributes" => { "state" => "UNRESOLVED_ISSUES", "platform" => "IOS" })
      [page, page(other), page(unresolved), page(submission.except("relationships")),
       page(submission, submission.merge("id" => "other"))].each do |rows|
        with_review_client(pages.merge(path => rows), [valid]) do
          error = assert_raises(RuntimeError) { apple(action, iap_ids: ids) }
          assert_equal "Expected one review submission for this app version", error.message
        end
      end
      with_review_client({}, []) { assert_equal result, apple(action)[:state] }
      assert_equal 0, @version.requests
    end
  end

  def test_review_scope_is_read_after_the_last_purchase_lookup
    final = page(review_item("appStoreVersion", "v10"), review_item("subscriptionVersion", MONTHLY),
                 review_item("subscriptionVersion", YEARLY))
    pages = subscription_pages
    path = "v1/subscriptions/6832759834/versions"
    draft = pages.fetch(path)
    pages[path] = [draft, lambda do
      final.fetch("data") << review_item("appEvent", "other")
      draft
    end]
    error = assert_raises(RuntimeError) { submit_review(BOTH, final: final, pages: pages) }
    assert_equal "Submission scope changed", error.message
    refute @review.submitted
  end

  def test_final_purchase_read_requires_the_same_single_draft_for_each_id
    items = [review_item("appStoreVersion", "v10"), review_item("subscriptionVersion", MONTHLY),
             review_item("subscriptionVersion", YEARLY)]
    path = "v1/subscriptions/6832759834/versions"
    replacement = purchase_row("different", 3, "READY_FOR_REVIEW")
    [page(purchase_row(YEARLY, 2, "APPROVED")), page(replacement),
     page(purchase_row(YEARLY, 2, "READY_FOR_REVIEW"), replacement)].each do |changed|
      pages = subscription_pages
      pages[path] = [pages.fetch(path), changed]
      assert_raises(RuntimeError) { submit_review(BOTH, final: items, pages: pages) }
      assert_empty pages.fetch(path)
      assert_equal 2, @tunes.posts.size
      refute @review.submitted
    end
  end

  def test_staged_and_final_items_reject_a_visible_non_draft_purchase_version
    purchase = review_item("inAppPurchaseVersion", "p1")
    app = review_item("appStoreVersion", "v10")
    draft = purchase_row("p1", 1, "READY_FOR_REVIEW", type: "inAppPurchaseVersions")
    stale = page(purchase).merge("included" => [draft.merge("attributes" => { "state" => "IN_REVIEW" })])
    pages = { "v2/inAppPurchases/123/versions" => page(draft), "next-items" => stale }
    assert_raises(RuntimeError) { submit_review("iap:123", staged: stale, final: [app, purchase], pages: pages) }
    assert_nil @draft.build
    assert_empty @tunes.posts
    final = page(app).merge("links" => { "next" => "next-items" })
    assert_raises(RuntimeError) { submit_review("iap:123", final: final, pages: pages) }
    refute @review.submitted
  end

  def test_unexpected_staged_items_stop_before_writes
    monthly = review_item("subscriptionVersion", MONTHLY)
    [["", monthly], [BOTH, review_item("subscriptionVersion", APPROVED)], [BOTH, review_item("appStoreVersion", "other")],
     [BOTH, review_item("appEvent", MONTHLY)], [BOTH, review_item("inAppPurchaseVersion", MONTHLY)]].each do |ids, item|
      error = assert_raises(RuntimeError) { submit_review(ids, staged: [item], final: []) }
      assert_equal "Another item is staged for review", error.message
      assert_nil @draft.build
      assert_nil @review.version_id
      refute @review.submitted
      assert_empty @tunes.posts
    end
  end

  def test_final_scope_rejects_missing_extra_duplicate_or_unidentified_items
    app = review_item("appStoreVersion", "v10")
    monthly = review_item("subscriptionVersion", MONTHLY)
    duplicate = monthly.merge("id" => "another-item")
    mixed = monthly.merge("relationships" => monthly["relationships"].merge(app["relationships"]))
    [[app], [monthly], [app, monthly, duplicate], [app, monthly, review_item("appEvent", "other")],
     [app, mixed], [app, monthly, duplicate.except("relationships")]].each do |items|
      error = assert_raises(RuntimeError) { submit_review("subscription:6854010581", final: items) }
      assert_equal "Submission scope changed", error.message
      refute @review.submitted
    end
  end

  def test_review_items_require_a_known_state_when_purchases_are_allowlisted
    app = review_item("appStoreVersion", "v10")
    monthly = review_item("subscriptionVersion", MONTHLY)
    [app.except("attributes"), app.merge("attributes" => {}), app.merge("attributes" => { "state" => "UNKNOWN" })].each do |item|
      error = assert_raises(RuntimeError) { submit_review("subscription:6854010581", final: [item, monthly]) }
      assert_equal "Cannot verify Apple reviewSubmissionItems", error.message
      refute @review.submitted
    end
  end

  def test_removed_review_items_need_distinct_ids_across_pages
    app = review_item("appStoreVersion", "v10")
    removed = review_item("subscriptionVersion", APPROVED, state: "REMOVED")
    first = { "data" => [app, removed], "links" => { "next" => "next-items" }, "meta" => { "paging" => { "total" => 3 } } }
    [removed, removed.except("id"), removed.merge("id" => "")].each do |item|
      error = assert_raises(RuntimeError) { submit_review("", final: first, pages: { "next-items" => page(item) }) }
      assert_equal "Cannot verify Apple reviewSubmissionItems", error.message
      refute @review.submitted
    end
  end

  def test_final_scope_checks_active_items_on_page_two_with_included_resources
    app = review_item("appStoreVersion", "v10")
    monthly = review_item("subscriptionVersion", MONTHLY)
    yearly = review_item("subscriptionVersion", YEARLY, state: "REMOVED")
    [app, monthly, yearly].each do |item|
      %w[appStoreVersion subscriptionVersion inAppPurchaseVersion].each do |name|
        item["relationships"][name] ||= { "data" => nil }
      end
    end
    first = { "data" => [app, monthly], "links" => { "next" => "next-items" }, "meta" => { "paging" => { "total" => 3 } },
              "included" => [{ "type" => "appStoreVersions", "id" => "v10", "attributes" => { "versionString" => "1.0.10" } },
                             purchase_row(MONTHLY, 1, "PREPARE_FOR_SUBMISSION")] }
    pages = subscription_pages
    related = purchase_row(YEARLY, 2, "APPROVED")
    pages["next-items"] = page(yearly).merge("included" => [related])
    submit_review("subscription:6854010581", final: first, pages: pages)
    assert @review.submitted

    yearly["attributes"]["state"] = "READY_FOR_REVIEW"
    related["attributes"]["state"] = "PREPARE_FOR_SUBMISSION"
    error = assert_raises(RuntimeError) { submit_review("subscription:6854010581", final: first, pages: pages) }
    assert_equal "Submission scope changed", error.message
    refute @review.submitted
  end

  def test_final_scope_rejects_incomplete_pages_even_when_all_expected_items_are_present
    items = [review_item("appStoreVersion", "v10"), review_item("subscriptionVersion", MONTHLY)]
    pages = subscription_pages.merge("empty" => {}, "malformed" => page.merge("data" => nil),
                                     "short" => page.merge("meta" => { "paging" => { "total" => 3 } }),
                                     "no-links" => { "data" => [] })
    [{}, { "links" => { "next" => "no-links" } }, { "links" => { "next" => "empty" } },
     { "links" => { "next" => "malformed" } }, { "links" => { "next" => "short" } },
     { "links" => {}, "meta" => { "paging" => { "total" => 3 } } },
     { "links" => {}, "meta" => { "paging" => { "limit" => 2, "nextCursor" => "more" } } }].each do |extra|
      error = assert_raises(RuntimeError) do
        submit_review("subscription:6854010581", final: extra.merge("data" => items), pages: pages)
      end
      assert_equal "Cannot verify Apple reviewSubmissionItems", error.message
      refute @review.submitted
    end
  end

  def test_incomplete_purchase_versions_stop_before_writes_even_with_one_draft
    [["subscription", "v1/subscriptions", "subscriptionVersion"],
     ["iap", "v2/inAppPurchases", "inAppPurchaseVersion"]].each do |kind, path, name|
      draft = purchase_row("p1", 2, "READY_FOR_REVIEW", type: "#{name}s")
      approved = purchase_row("p0", 1, "APPROVED", type: "#{name}s")
      items = [review_item("appStoreVersion", "v10"), review_item(name, "p1")]
      first = { "data" => [draft, approved], "links" => { "next" => "next-page" }, "meta" => { "paging" => { "total" => 3 } } }
      cases = [
        [first.except("links", "meta"), {}],
        [first.merge("links" => {}), {}],
        [page(draft, approved).merge("meta" => { "paging" => { "limit" => 2, "nextCursor" => "more" } }), {}],
        [first, {}],
        [first, page(approved)],
        [first, page(approved.except("id"))],
        [first, page(approved.merge("id" => ""))]
      ]
      cases.each do |page, second|
        pages = { "#{path}/123/versions" => page, "next-page" => second }
        error = assert_raises(RuntimeError) { submit_review("#{kind}:123", final: items, pages: pages) }
        assert_equal "Cannot verify Apple #{name}s", error.message
        assert_nil @draft.build
        assert_empty @tunes.posts
        refute @review.submitted
      end
    end
  end

  def test_withdrawn_subscription_versions_are_not_documented_draft_transitions
    ["subscription:6854010581", "subscription:6854010581@#{MONTHLY}"].each do |ids|
      pages = { "v1/subscriptions/6854010581/versions" => page(purchase_row(MONTHLY, 1, "DEVELOPER_REJECTED")) }
      error = assert_raises(RuntimeError) { submit_review(ids, final: [], pages: pages) }
      assert_equal "Expected one draft version for subscription:6854010581", error.message
      assert_empty @tunes.posts
      refute @review.submitted
    end
  end

  def test_missing_or_ambiguous_draft_across_pages_stops_before_writes
    path = "v1/subscriptions/6832759834/versions"
    missing = subscription_pages
    missing.fetch(path).fetch("data").pop
    ambiguous = subscription_pages
    ambiguous.fetch(path)["links"] = { "next" => "next-page" }
    ambiguous["next-page"] = page(purchase_row("other", 3, "READY_FOR_REVIEW"))
    [missing, ambiguous].each do |pages|
      error = assert_raises(RuntimeError) { submit_review(BOTH, final: [], pages: pages) }
      assert_equal "Expected one draft version for subscription:6832759834", error.message
      assert_nil @draft.build
      refute @review.submitted
      assert_empty @tunes.posts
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
    other = { "type" => "builds", "id" => "other", "attributes" => { "version" => "1703" } }
    with_draft_response({ "data" => other }) { assert_equal "another-build", apple("submit")[:reason] }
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
