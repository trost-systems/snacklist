/// Legacy wire format for pending offline edits from older app versions.
library;

import 'package:flutter/foundation.dart' show immutable;

/// Original input mode stored by the legacy client.
enum PriceBasis() {
  unit,
  line,
}

/// What a unit price is per: a piece, a kilogram or a litre (the German
/// Grundpreis units).
enum PricePer() {
  piece,
  kg,
  l,
}

/// An item's price: [unitMicros] (millionths of the currency unit, so a
/// third of 1,00 € stays exact enough to sum back) per [per] in
/// [currency] (ISO 4217), saved at [pricedAt] (the device's clock).
@immutable
class const Price({
  required final int unitMicros,
  required final PriceBasis basis,
  required final PricePer per,
  required final String currency,
  required final DateTime pricedAt,
}) {
  /// Null unless all five columns are set (`items_price_complete`).
  static Price? fromColumns(Map<String, Object?> json) {
    if (json case {
      'price_unit_micros': final int micros,
      'price_basis': final String basis,
      'price_per': final String per,
      'price_currency': final String currency,
      'priced_at': final String at,
    }) {
      final b = PriceBasis.values.asNameMap()[basis];
      final p = PricePer.values.asNameMap()[per];
      if (b != null && p != null) {
        return Price(
          unitMicros: micros,
          basis: b,
          per: p,
          currency: currency,
          pricedAt: DateTime.parse(at),
        );
      }
    }
    return null;
  }

  Map<String, Object?> toColumns() => {
    'price_unit_micros': unitMicros,
    'price_basis': basis.name,
    'price_per': per.name,
    'price_currency': currency,
    'priced_at': pricedAt.toUtc().toIso8601String(),
  };

  static const noColumns = <String, Object?>{
    'price_unit_micros': null,
    'price_basis': null,
    'price_per': null,
    'price_currency': null,
    'priced_at': null,
  };

  @override
  bool operator ==(Object other) =>
      other is Price &&
      other.unitMicros == unitMicros &&
      other.basis == basis &&
      other.per == per &&
      other.currency == currency &&
      other.pricedAt.isAtSameMomentAs(pricedAt);

  @override
  int get hashCode => Object.hash(
    unitMicros,
    basis,
    per,
    currency,
    pricedAt.microsecondsSinceEpoch,
  );

  @override
  String toString() => 'Price(${toColumns()})';
}
