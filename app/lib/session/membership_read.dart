import 'package:supabase_flutter/supabase_flutter.dart';

/// All memberships, including on a mixed account or during rollback.
/// The original household name and actual shared title can differ.
/// Older servers only understand the no-argument request.
Future<List<dynamic>> readMemberships(SupabaseClient client) async {
  try {
    return await client.rpc<List<dynamic>>(
      'my_households',
      params: {'p_list_signals': true},
    );
  } on PostgrestException catch (e) {
    if (e.code != 'PGRST202') {
      rethrow;
    }
    return await client.rpc<List<dynamic>>('my_households');
  }
}
