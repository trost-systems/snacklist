# frozen_string_literal: true

require_relative "listing_package"

# Works inside the publisher's one app edit. Only PublicStore validates,
# commits or aborts the edit, together with the verified production track.
class PlayAssets
  def initialize(client, package)
    raise "Wrong Play app" unless client.current_package_name == "com.snacklist.app"

    @api = client.client
    @edit = [client.current_package_name, client.current_edit.id]
    @package = package
  end

  # The first inspection precedes Apple's submission. Check access and
  # unexpected listing slots now. The later Play edit reads them again.
  def preflight!
    inventory
    true
  end

  def stage!
    current = inventory
    current.each do |locale, row|
      fields = @package.text("Play", locale)
      unless fields_match?(row.fetch(:listing), fields)
        listing = Google::Apis::AndroidpublisherV3::Listing.new(language: locale, **fields)
        @api.update_edit_listing(*@edit, locale, listing)
      end
      @package.media("Play", locale).each do |slot, files|
        old = row.fetch(:images).fetch(slot)
        next if old == checksums(files)

        @api.deleteall_edit_image(*@edit, locale, slot) unless old.empty?
        files.each do |path|
          response = @api.upload_edit_image(*@edit, locale, slot, upload_source: path, content_type: "image/png")
          raise "Play did not accept the reviewed #{locale} #{slot}" unless response.image&.sha256 == Digest::SHA256.file(path).hexdigest
        end
      end
    end
    verify!
  end

  def verify!
    inventory.each do |locale, row|
      raise "Play listing copy differs for #{locale}" unless fields_match?(row.fetch(:listing), @package.text("Play", locale))

      @package.media("Play", locale).each do |slot, files|
        unless row.fetch(:images).fetch(slot) == checksums(files)
          raise "Play #{locale} #{slot} differs from the reviewed order or files"
        end
      end
    end
  end

  private

  def checksums(files) = files.map { |path| Digest::SHA256.file(path).hexdigest }

  def fields_match?(listing, fields)
    fields.all? { |key, value| listing.public_send(key) == value }
  end

  def images(locale, slot)
    list = @api.list_edit_images(*@edit, locale, slot)
    Array(list.images).map do |image|
      raise "Missing Play image receipt for #{locale} #{slot}" unless image.sha256.to_s.match?(/\A[0-9a-f]{64}\z/)

      image.sha256
    end
  end

  def inventory
    rows = @api.list_edit_listings(*@edit).listings
    unless rows&.map(&:language)&.sort == ListingPackage::LOCALES && rows.all? { |row| row.video.to_s.empty? }
      raise "Inspect extra Play languages, missing translations or an existing video"
    end

    rows.to_h do |listing|
      locale = listing.language
      %w[wearScreenshots tvScreenshots tvBanner].each do |slot|
        raise "Inspect Play #{slot} before replacing the main listing" unless images(locale, slot).empty?
      end
      slots = @package.media("Play", locale).keys.to_h { |slot| [slot, images(locale, slot)] }
      [locale, { listing: listing, images: slots }]
    end
  end
end
