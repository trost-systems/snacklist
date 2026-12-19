# frozen_string_literal: true

# A UI-only Xcode project stays outside Runner. It can address only the app
# already installed on the caller's simulator. No developer team or key.
require "xcodeproj"
require "fileutils"

where = File.expand_path(ARGV.fetch(0))
FileUtils.mkdir_p(where)
FileUtils.cp(File.join(__dir__, "ios-smoke.swift"), File.join(where, "Recovery.swift"))
Dir.chdir(where)
name = "SnacklistRecovery"
project = Xcodeproj::Project.new("#{name}.xcodeproj")
target = project.new_target(:ui_test_bundle, name, :ios, "17.0")
target.build_configurations.each do |config|
  config.build_settings.merge!(
    "GENERATE_INFOPLIST_FILE" => "YES", "PRODUCT_BUNDLE_IDENTIFIER" => "app.snacklist.RecoveryTest",
    "SWIFT_VERSION" => "5.0", "SUPPORTED_PLATFORMS" => "iphonesimulator",
    "TARGETED_DEVICE_FAMILY" => "1", "COMPILER_INDEX_STORE_ENABLE" => "NO"
  )
end
target.add_file_references([project.main_group.new_file("Recovery.swift")])
project.save
scheme = Xcodeproj::XCScheme.new
scheme.configure_with_targets(nil, target)
scheme.save_as(project.path, name)
