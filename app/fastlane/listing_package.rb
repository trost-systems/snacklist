# frozen_string_literal: true

require "digest"
require "fileutils"
require "json"

# Use the same reviewed checkout for the owner's gallery and store writes.
# No remote input can select a branch, a local path or a different build.
class ListingPackage
  ROOT = File.expand_path("../..", __dir__)
  PLAN = JSON.parse(File.read(File.join(ROOT, "ops/release-guard/lib/store-listing.json"))).freeze
  LOCALES = %w[de-DE en-US].freeze
  COPY = { "Apple" => %w[name subtitle description keywords promotional_text],
           "Play" => %w[title short_description full_description] }.freeze
  # The App Store Connect display type names predate the current 6.9" / 13" labels.
  MEDIA = {
    "Apple" => { "APP_IPHONE_67" => ["iPhone-6.9", 6], "APP_IPAD_PRO_3GEN_129" => ["iPad-13", 6],
                 "IPHONE_67" => ["Preview", 1] },
    "Play" => { "phoneScreenshots" => ["Phone", 6], "sevenInchScreenshots" => ["Tablet-7", 6],
                "tenInchScreenshots" => ["Tablet-10", 6], "featureGraphic" => ["Feature-graphic", 1],
                "icon" => ["Icon", 1] }
  }.freeze
  ICON = "design/brand/market/lettering/symbol/avatar-512.png"
  BASE = "marketing/store-listings"
  TARGET = %w[run attempt sha version build].freeze
  POSTER_FRAME = 201
  POSTER = format("00:00:%02d:%02d", *POSTER_FRAME.divmod(30))
  attr_reader :digest

  def self.for_submission(candidate)
    matches = TARGET.all? { |key| candidate[key] == PLAN.fetch(key) }
    requested = candidate["listing"]
    return nil if requested.nil? && candidate["build"] != PLAN.fetch("build")

    raise "Listing approval does not match the candidate" unless matches && requested == PLAN.fetch("sha256")

    new.verify!
  end

  def initialize(root: ROOT)
    @root = File.realpath(root)
    @text = {}
    @media = {}
    @receipts = {}
    @alt = JSON.parse(read("#{BASE}/alt.json"))
    @preview = {}
    @descriptions = {}
    COPY.each do |store, fields|
      LOCALES.each do |locale|
        key = "#{store}/#{locale}"
        folder = store == "Apple" ? locale : "android/#{locale}"
        @text[key] = fields.to_h do |field|
          value = read("app/fastlane/metadata/#{folder}/#{field}.txt").force_encoding("UTF-8").delete_suffix("\n")
          raise "Invalid listing copy" if !value.valid_encoding? || value.strip.empty?

          [field.to_sym, value]
        end
        @media[key] = MEDIA.fetch(store).to_h do |slot, (group, count)|
          [slot, files(key, group, count)]
        end
      end
    end
    raise "Unexpected image descriptions" unless @alt.empty?

    @digest = Digest::SHA256.hexdigest(JSON.generate([PLAN.values_at(*TARGET), POSTER, COPY, MEDIA, @receipts.sort]))
  end

  def verify!
    raise "Listing files have changed since review" unless digest == PLAN.fetch("sha256")

    self
  end

  def text(store, locale) = @text.fetch("#{store}/#{locale}")
  def media(store, locale) = @media.fetch("#{store}/#{locale}")

  # Only approved public media and listing copy enter the static preview.
  def gallery!
    verify!
    dest = File.join(@root, "ops/release-guard/public/assets/store", digest)
    @preview.each do |file, source|
      FileUtils.mkdir_p(File.dirname(File.join(dest, file)))
      FileUtils.cp(source, File.join(dest, file))
      next unless file.end_with?(".mp4")

      # Use the store's actual still frame without loading a 20 MB video on mobile.
      system("ffmpeg", "-v", "error", "-y", "-i", source, "-vf", "select=eq(n\\,#{POSTER_FRAME})",
             "-frames:v", "1", File.join(dest, "#{file}.png"), exception: true)
    end
    File.write(File.join(dest, "index.json"), JSON.generate({ sha256: digest, text: @text,
                                                             files: @preview.keys, alt: @descriptions }))
  end

  private

  def read(relative)
    path = File.join(@root, relative)
    raise "Expected a regular store file" unless File.file?(path) && File.realpath(path) == path

    bytes = File.binread(path)
    @receipts[relative] = Digest::SHA256.hexdigest(bytes)
    bytes
  end

  def files(key, group, count)
    folder = "#{key}/#{group}"
    icon = group == "Icon"
    names = icon ? ["icon-512.ON-HOLD.png"] : Dir.children(File.join(@root, BASE, folder)).sort
    raise "Missing listing media for #{folder}" unless names.length == count

    names.each_with_index.map do |name, i|
      format = group == "Preview" ? "mp4" : "png"
      unless name.match?(/\A[a-z0-9-]+\.ON-HOLD\.#{format}\z/) && (count == 1 || name.start_with?("#{i + 1}-"))
        raise "Unexpected listing media path or order for #{folder}"
      end

      file = "#{folder}/#{name}"
      relative = icon ? ICON : "#{BASE}/#{file}"
      raise "Empty store asset" if read(relative).empty?
      if format == "png"
        label = @alt.delete(file)
        raise "Missing image description for #{file}" unless label.is_a?(String) && !label.strip.empty?

        @descriptions[file] = label
      end
      @preview[file] = File.join(@root, relative)
    end
  end
end

if $PROGRAM_NAME == __FILE__
  package = ListingPackage.new
  case ARGV
  when ["digest"] then puts package.digest
  when ["gallery"] then package.gallery!
  when ["check"] then puts "Verified listing #{package.verify!.digest}"
  else abort "Usage: ruby app/fastlane/listing_package.rb check|digest|gallery"
  end
end
