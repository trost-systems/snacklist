final _drugstore = RegExp(
  r'^(dm|rossmann|müller|boots|walgreens|cvs)\b',
  caseSensitive: false,
);
final _household = RegExp(
  r'\b(toothpaste|zahnpasta|soap|seife|shampoo|detergent|waschmittel|toilet paper|toilettenpapier|dish soap|spülmittel|cleaner|reiniger)\b',
  caseSensitive: false,
);

/// Match household goods to the first drugstore and food to the first
/// grocery store. Fall back to the first stop when there is no such match.
String guestStoreFor(String name, Set<String> stores) {
  final household = _household.hasMatch(name);
  return stores.where((s) => _drugstore.hasMatch(s) == household).firstOrNull ??
      stores.firstOrNull ??
      '';
}
