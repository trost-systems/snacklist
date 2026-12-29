# frozen_string_literal: true

# A historical receipt can confirm who uploaded a build. Only the current
# edit can tell us whether Play can promote its exact bundle.
module PlayUpload
  module_function

  PACKAGE = "com.snacklist.app"
  class Unavailable < RuntimeError; end

  HASH = /\A[0-9a-f]{64}\z/
  FIELDS = %w[run attempt sha build aab identity].freeze

  def receipt(candidate)
    return unless candidate.key?("playUpload")

    proof = candidate.fetch("playUpload")
    resuming = candidate["phase"] == "submit-play" && candidate["retryAllowed"] == "submit-play"
    unless proof.is_a?(Hash) && candidate["status"] == "approved" && !candidate["pausedAt"] &&
           !candidate["retryRequired"] && (resuming || %w[qualified submit-apple].include?(candidate["phase"])) &&
           candidate["identity"].to_s.match?(HASH) && candidate["sha"].to_s.match?(/\A[0-9a-f]{40}\z/) &&
           %w[run attempt].all? { |key| candidate[key].is_a?(String) && candidate[key].match?(/\A[1-9]\d{0,16}\z/) } &&
           FIELDS.all? { |key| proof.fetch(key) == candidate.fetch(key) }
      raise "Upload receipt differs from the approved release"
    end
    proof
  end

  def verify!(client, build, digest, proof)
    raise "Missing approved Play bundle digest" unless digest.is_a?(String) && digest.match?(HASH)
    if proof && !(client.current_package_name == PACKAGE && proof["build"] == build && proof["aab"] == digest)
      raise "Upload receipt differs from the requested Play bundle"
    end

    bundles = client.client.list_edit_bundles(client.current_package_name, client.current_edit.id).bundles
    unless bundles.is_a?(Array) && !bundles.empty? && bundles.all? { |b| b.version_code.to_s.match?(/\A[1-9]\d{0,9}\z/) } &&
           bundles.map { |b| b.version_code.to_s }.uniq.size == bundles.size
      raise "Missing or ambiguous Play bundle inventory"
    end
    current = bundles.find { |b| b.version_code.to_s == build.to_s }
    # Play still served generated APKs for 1756 but refused its track update.
    raise Unavailable, "Play's current edit cannot use build #{build}. Check the bundle library." unless current
    raise "Play bundle digest differs for build #{build}" unless current.sha256.to_s.downcase == digest
  end
end
