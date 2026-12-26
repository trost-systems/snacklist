# frozen_string_literal: true

require "json"
require "digest"

# Store operations shared by internal and public releases. The caller must pass the
# already selected version + build. Never pick "latest" at publication time.
module StoreRelease
  module_function

  def permanent_upload_error?(message)
    message.match?(/Invalid Pre-Release Train|train version .* is closed|CFBundleShortVersionString|(?:ITMS-|\b)90186\b|(?:ITMS-|\b)90062\b/i)
  end

  # Inventory includes TestFlight-only uploads (state TESTFLIGHT) so the
  # plan can raise the build number. They do not consume the marketing
  # version: Apple closes a pre-release train only after that version is
  # submitted for review or released (ITMS-90186 / ITMS-90062).
  def versions(app, builds)
    versions = app.get_app_store_versions(filter: { platform: "IOS" }, includes: nil).map do |v|
      { version: v.version_string, state: v.app_version_state || v.app_store_state }
    end
    uploads = builds.filter_map do |b|
      next if b.expired || !%w[VALID PROCESSING].include?(b.processing_state)
      next unless b.platform == "IOS"

      { version: b.app_version, state: "TESTFLIGHT" }
    end
    versions + uploads.uniq
  end

  def play_snapshot(service, package)
    %w[internal alpha beta production].to_h do |track|
      releases = service.list_application_track_releases("applications/#{package}/tracks/#{track}").releases
      rows = Array(releases).map do |r|
        { state: r.release_lifecycle_state.to_s.delete_prefix("RELEASE_LIFECYCLE_STATE_"),
          builds: Array(r.active_artifacts).map { |a| Integer(a.version_code.to_s, 10) } }
      end
      [track, rows]
    end
  end

  # Supply's default commit may cancel a production review. The policy must be
  # passed on the edit itself, even when a preflight moments earlier saw no review.
  def commit(client, defer: false)
    options = { changes_in_review_behavior: "ERROR_IF_IN_REVIEW" }
    options[:changes_not_sent_for_review] = true if defer
    client.client.commit_edit(client.current_package_name, client.current_edit.id, **options)
  end

  def upload_internal(client, path:, build:, status:, upload:)
    raise "Unexpected internal release status" unless %w[draft completed].include?(status)

    api = Google::Apis::AndroidpublisherV3
    # The Supply helper returns only versionCode. Keep the receipt from
    # Google's upload endpoint and compare its digest before changing a track.
    expected = Digest::SHA256.file(path).hexdigest
    result = client.client.upload_edit_bundle(client.current_package_name, client.current_edit.id,
                                              upload_source: path, content_type: "application/octet-stream")
    code = result.version_code
    raise "The bundle versionCode does not match the candidate" unless code.to_s == build.to_s
    raise "The Play upload digest does not match the candidate" unless result.sha256.to_s.downcase == expected

    release = api::TrackRelease.new(status: status, version_codes: [code])
    client.update_track("internal", api::Track.new(track: "internal", releases: [release]))
    client.validate_current_edit!
    if upload
      commit(client)
      committed = true
    end
  ensure
    client.abort_current_edit unless committed
  end
end
