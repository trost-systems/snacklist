/// Native installs have no other browser tabs sharing the SDK identity.
bool matches(String key, Object? id) => true;

Stream<void> changes(Set<String> keys) => const Stream.empty();
