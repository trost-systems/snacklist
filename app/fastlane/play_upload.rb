# frozen_string_literal: true

require "base64"

# An edit can stop listing an older internal bundle. Never turn a missing
# version into "use latest", or accept a digest mismatch as a missing version.
module PlayUpload
  module_function

  PACKAGE = "com.snacklist.app"
  # Play app signing certificate in docs/RELEASE.md, distinct from the upload certificate.
  SIGNING = "c86fd957c8056b68e1c17cbc1bc550a34536590a9bf49e254e18630c8f912aeb"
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

    bundles = client.client.list_edit_bundles(client.current_package_name, client.current_edit.id).bundles
    unless bundles.is_a?(Array) && !bundles.empty? && bundles.all? { |b| b.version_code.to_s.match?(/\A[1-9]\d{0,9}\z/) } &&
           bundles.map { |b| b.version_code.to_s }.uniq.size == bundles.size
      raise "Missing or ambiguous Play bundle inventory"
    end
    current = bundles.find { |b| b.version_code.to_s == build.to_s }
    if current
      raise "Play bundle digest differs for build #{build}" unless current.sha256.to_s.downcase == digest

      return
    end

    newer = proof && proof["newer"]
    unless client.current_package_name == PACKAGE && proof && proof["build"] == build && proof["aab"] == digest &&
           newer.is_a?(Hash) && newer["build"].is_a?(Integer) && newer["build"] > build &&
           newer["aab"].to_s.match?(HASH) && newer["aab"] != digest &&
           bundles.any? { |b| b.version_code.to_s == newer["build"].to_s && b.sha256.to_s.downcase == newer["aab"] }
      raise "Play does not list build #{build} and no verified newer internal upload explains its absence"
    end

    # Read-only, scoped to this package and exact version. The signing key
    # proves the generated APK belongs to this app. The original, separately
    # checked Play upload receipt supplies the AAB digest.
    keys = client.client.list_generatedapks(PACKAGE, build).generated_apks
    unless keys.is_a?(Array) && keys.size == 1 && signing_key?(keys.first.certificate_sha256_hash) &&
           installable?(keys.first)
      raise "Play cannot confirm signed APKs for the approved build #{build}"
    end
    puts "Verified Play build #{build} from its original upload and signed APKs after internal build #{newer['build']}"
  end

  def signing_key?(value)
    return false unless value.is_a?(String)

    bytes = [SIGNING].pack("H*")
    [SIGNING, SIGNING.scan(/../).join(":")].include?(value.downcase) ||
      [Base64.strict_encode64(bytes), Base64.urlsafe_encode64(bytes), Base64.urlsafe_encode64(bytes, padding: false)].include?(value)
  end

  def installable?(key)
    apks = Array(key.generated_split_apks) + Array(key.generated_standalone_apks) + [key.generated_universal_apk]
    apks.compact.any? { |apk| apk.download_id.is_a?(String) && !apk.download_id.empty? }
  end
end
