import 'package:flutter_test/flutter_test.dart';
import 'package:korzinka3d/i18n.dart';
import 'package:korzinka3d/models.dart';
import 'package:korzinka3d/store3d/engine.dart';

void main() {
  test('money format', () {
    T.lang = 'ru';
    expect(T.money(19900).replaceAll(' ', ' '), '19 900 сум');
  });

  test('route avoids shelves and reaches target', () {
    final m = StoreMap.from({
      'width': 20,
      'height': 12,
      'sections': [
        {'id': 1, 'slug': 'kirish', 'type': 'entrance', 'name': {'uz': 'Kirish'}, 'x': 0, 'y': 10, 'width': 4, 'height': 2},
        {'id': 2, 'slug': 'sut', 'type': 'zone', 'name': {'uz': 'Sut'}, 'x': 6, 'y': 2, 'width': 8, 'height': 3},
      ],
    });
    final s = Scene.build(m);
    final r = s.route([s.entrance, const Offset(10, 3.5)]);
    expect(r, isNotEmpty);
    for (var i = 0; i + 1 < r.length; i++) {
      for (var k = 0; k <= 10; k++) {
        final p = Offset.lerp(r[i], r[i + 1], k / 10)!;
        if (p.dy < s.height) expect(s.blocked(p.dx, p.dy, 0.05), isFalse, reason: '$p');
      }
    }
    expect((r.last - const Offset(10, 3.5)).distance, lessThan(2.0));
  });
}
