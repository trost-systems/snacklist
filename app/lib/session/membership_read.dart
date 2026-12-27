import 'package:supabase_flutter/supabase_flutter.dart';

/// Null means the account cannot use lists yet. Never treat an incomplete
/// response as removals, which would discard offline queues.
Future<List<dynamic>> readMemberships(SupabaseClient client) async {
  final rows = await client.rpc<List<dynamic>?>('my_shopping_lists');
  if (rows == null ||
      rows.any(
        (row) =>
            row is! Map<String, dynamic> ||
            row['list_id'] is! String ||
            row['id'] is! String ||
            row['name'] is! String,
      )) {
    throw const FormatException('Incomplete shopping list memberships');
  }
  return rows;
}
