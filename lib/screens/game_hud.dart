
import 'dart:math' as math;

import 'package:flutter/material.dart';
import 'package:provider/provider.dart';

import '../i18n.dart';
import '../state.dart';
import '../store3d/engine.dart';
import '../theme.dart';
import 'cart.dart';
import 'store_map.dart' show ViewMode;

/// Элементы игрового интерфейса — как на korzinka.visage.my в телефоне.

const _glass = Color(0x8C2A2A30);

class HudLogo extends StatelessWidget {
  const HudLogo({super.key});
  @override
  Widget build(BuildContext context) => Container(
        width: 84,
        height: 84,
        padding: const EdgeInsets.all(10),
        decoration: BoxDecoration(
          shape: BoxShape.circle,
          color: Colors.white.withValues(alpha: .62),
          boxShadow: const [BoxShadow(color: Colors.black26, blurRadius: 10)],
        ),
        child: Image.asset('assets/images/ansor_ai.webp', filterQuality: FilterQuality.high),
      );
}

class HudSquareBtn extends StatelessWidget {
  final IconData icon;
  final VoidCallback onTap;
  const HudSquareBtn({super.key, required this.icon, required this.onTap});
  @override
  Widget build(BuildContext context) => Material(
        color: _glass,
        borderRadius: BorderRadius.circular(16),
        child: InkWell(
          borderRadius: BorderRadius.circular(16),
          onTap: onTap,
          child: SizedBox(width: 52, height: 52, child: Icon(icon, color: Colors.white, size: 26)),
        ),
      );
}

class HudCartPill extends StatelessWidget {
  const HudCartPill({super.key});
  @override
  Widget build(BuildContext context) {
    final cart = context.select<AppState, (int, int)>((s) {
      final u = s.cart.summary.units.round();
      return (u > 0 ? u : s.cart.items.length, s.cart.summary.subtotal);
    });
    return Material(
      color: K.red,
      borderRadius: BorderRadius.circular(26),
      elevation: 3,
      child: InkWell(
        borderRadius: BorderRadius.circular(26),
        onTap: () => Navigator.of(context).push(MaterialPageRoute(builder: (_) => const CartScreen(standalone: true))),
        child: SizedBox(
          height: 52,
          child: Padding(
            padding: const EdgeInsets.fromLTRB(12, 0, 16, 0),
            child: Row(mainAxisSize: MainAxisSize.min, children: [
              Stack(clipBehavior: Clip.none, children: [
                const Icon(Icons.shopping_basket_outlined, color: Colors.white, size: 28),
                if (cart.$1 > 0)
                  Positioned(
                    left: -8,
                    top: -12,
                    child: Container(
                      padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 2),
                      constraints: const BoxConstraints(minWidth: 24),
                      decoration: BoxDecoration(color: K.yellow, borderRadius: BorderRadius.circular(12)),
                      child: Text('${cart.$1}', textAlign: TextAlign.center, style: const TextStyle(color: K.ink, fontWeight: FontWeight.w900, fontSize: 13)),
                    ),
                  ),
              ]),
              const SizedBox(width: 10),
              Text(T.number(cart.$2), style: const TextStyle(color: Colors.white, fontSize: 22, fontWeight: FontWeight.w900, fontStyle: FontStyle.italic)),
            ]),
          ),
        ),
      ),
    );
  }
}

class HudCircleBtn extends StatelessWidget {
  final double size;
  final IconData icon;
  final VoidCallback onTap;
  final bool active;
  const HudCircleBtn({super.key, required this.size, required this.icon, required this.onTap, this.active = false});
  @override
  Widget build(BuildContext context) => Material(
        color: active ? K.yellow.withValues(alpha: .9) : Colors.white.withValues(alpha: .14),
        shape: CircleBorder(side: BorderSide(color: active ? K.yellow : Colors.white.withValues(alpha: .55), width: 2)),
        child: InkWell(
          customBorder: const CircleBorder(),
          onTap: onTap,
          child: SizedBox(width: size, height: size, child: Icon(icon, color: active ? K.ink : Colors.white, size: size * .38)),
        ),
      );
}

class HudHint extends StatelessWidget {
  final String text;
  const HudHint(this.text, {super.key});
  @override
  Widget build(BuildContext context) => Container(
        constraints: const BoxConstraints(maxWidth: 220),
        padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 7),
        decoration: BoxDecoration(color: _glass, borderRadius: BorderRadius.circular(12)),
        child: Text(text, maxLines: 1, overflow: TextOverflow.ellipsis, style: const TextStyle(color: Colors.white, fontWeight: FontWeight.w700)),
      );
}

// ------------------------------------------------------------------ круглая мини-карта

class RoundMiniMap extends StatelessWidget {
  final Scene scene;
  final Offset pos;
  final double yaw;
  final List<Offset> route;
  final Offset? target;
  const RoundMiniMap({super.key, required this.scene, required this.pos, required this.yaw, required this.route, this.target});

  @override
  Widget build(BuildContext context) => Container(
        width: 96,
        height: 96,
        decoration: BoxDecoration(
          shape: BoxShape.circle,
          color: const Color(0xFFDCD5C8),
          border: Border.all(color: Colors.white.withValues(alpha: .8), width: 3),
          boxShadow: const [BoxShadow(color: Colors.black38, blurRadius: 8)],
        ),
        child: ClipOval(child: CustomPaint(painter: _RoundMapPainter(scene, pos, yaw, route, target))),
      );
}

class _RoundMapPainter extends CustomPainter {
  final Scene s;
  final Offset pos;
  final double yaw;
  final List<Offset> route;
  final Offset? target;
  _RoundMapPainter(this.s, this.pos, this.yaw, this.route, this.target);

  @override
  void paint(Canvas canvas, Size size) {
    const k = 4.2; // пикселей на метр
    final c = size.center(Offset.zero);
    canvas.save();
    canvas.translate(c.dx, c.dy + 16);
    canvas.rotate(-yaw);
    canvas.scale(k);
    canvas.translate(-pos.dx, -pos.dy);
    canvas.drawRect(Rect.fromLTWH(0, 0, s.width, s.height), Paint()..color = const Color(0xFFF3EEE4));
    for (final p in s.pieces) {
      if (p.kind == 'wall' || p.kind == 'screen') continue;
      canvas.drawRect(p.rect, Paint()..color = p.kind == 'mat' ? K.red : p.top);
    }
    if (route.length > 1) {
      canvas.drawPath(
          Path()..addPolygon(route, false),
          Paint()
            ..style = PaintingStyle.stroke
            ..strokeWidth = .6
            ..color = K.red);
    }
    if (target != null) canvas.drawCircle(target!, .9, Paint()..color = K.red);
    canvas.restore();
    // игрок — стрелка, смотрит вверх
    final p = Offset(c.dx, c.dy + 16);
    final arrow = Path()
      ..moveTo(p.dx, p.dy - 9)
      ..lineTo(p.dx + 7, p.dy + 7)
      ..lineTo(p.dx, p.dy + 3)
      ..lineTo(p.dx - 7, p.dy + 7)
      ..close();
    canvas.drawPath(arrow, Paint()..color = K.ink);
  }

  @override
  bool shouldRepaint(covariant CustomPainter o) => true;
}

// ------------------------------------------------------------------ тележка

class TrolleyOverlay extends StatelessWidget {
  const TrolleyOverlay({super.key});
  @override
  Widget build(BuildContext context) => Center(
        // ширину ограничиваем, чтобы в альбомной ориентации тележка не растягивалась
        child: SizedBox(width: math.min(MediaQuery.of(context).size.width, 430), height: 150, child: CustomPaint(painter: _TrolleyPainter())),
      );
}

class _TrolleyPainter extends CustomPainter {
  @override
  void paint(Canvas canvas, Size size) {
    final w = size.width, h = size.height;
    final l = w * .27, r = w * .73;
    // корзина (решётка)
    final basket = Path()
      ..moveTo(l + 6, 34)
      ..lineTo(r - 6, 34)
      ..lineTo(r + w * .05, h + 4)
      ..lineTo(l - w * .05, h + 4)
      ..close();
    canvas.drawPath(basket, Paint()..color = const Color(0x40C9CCD1));
    canvas.save();
    canvas.clipPath(basket);
    final wire = Paint()
      ..color = const Color(0xCCD9DCE0)
      ..strokeWidth = 2;
    for (var x = l - w * .05; x < r + w * .05; x += 13) {
      canvas.drawLine(Offset(x, 34), Offset(x + (x - w / 2) * .12, h + 4), wire);
    }
    for (var y = 34.0; y < h + 4; y += 13) {
      canvas.drawLine(Offset(0, y), Offset(w, y), wire);
    }
    // серая табличка на передней стенке
    canvas.drawRRect(RRect.fromRectAndRadius(Rect.fromLTWH(w * .4, 52, w * .2, h - 40), const Radius.circular(3)), Paint()..color = const Color(0xCC8E9197));
    canvas.restore();
    canvas.drawPath(
        basket,
        Paint()
          ..style = PaintingStyle.stroke
          ..strokeWidth = 3
          ..color = const Color(0xFFBFC3C8));
    // стойки ручки
    final post = Paint()
      ..color = const Color(0xFFA9ADB3)
      ..strokeWidth = 6
      ..strokeCap = StrokeCap.round;
    canvas.drawLine(Offset(l, 14), Offset(l + 6, 40), post);
    canvas.drawLine(Offset(r, 14), Offset(r - 6, 40), post);
    // красная ручка
    final handle = RRect.fromRectAndRadius(Rect.fromLTRB(l - 6, 4, r + 6, 20), const Radius.circular(8));
    canvas.drawRRect(handle.shift(const Offset(0, 2)), Paint()..color = Colors.black26);
    canvas.drawRRect(handle, Paint()..color = K.red);
    canvas.drawRRect(RRect.fromRectAndRadius(Rect.fromLTRB(l, 6, r, 10), const Radius.circular(3)), Paint()..color = Colors.white.withValues(alpha: .25));
  }

  @override
  bool shouldRepaint(covariant CustomPainter o) => false;
}

// ------------------------------------------------------------------ настройки в игре

class GameSettingsSheet extends StatelessWidget {
  final void Function(ViewMode) onMode;
  final VoidCallback onCatalog, onExit;
  const GameSettingsSheet({super.key, required this.onMode, required this.onCatalog, required this.onExit});

  @override
  Widget build(BuildContext context) => SafeArea(
        child: Padding(
          padding: const EdgeInsets.fromLTRB(16, 0, 16, 16),
          child: Column(mainAxisSize: MainAxisSize.min, crossAxisAlignment: CrossAxisAlignment.stretch, children: [
            Text(T.of('view_mode'), style: const TextStyle(fontSize: 18, fontWeight: FontWeight.w800)),
            const SizedBox(height: 10),
            Row(children: [
              for (final (m, icon, key) in const [
                (ViewMode.walk, Icons.directions_walk, 'view_walk'),
                (ViewMode.orbit, Icons.view_in_ar, 'view_3d'),
                (ViewMode.top, Icons.map_outlined, 'view_2d'),
              ])
                Expanded(
                  child: Padding(
                    padding: const EdgeInsets.symmetric(horizontal: 4),
                    child: OutlinedButton.icon(onPressed: () => onMode(m), icon: Icon(icon, color: K.red), label: Text(T.of(key))),
                  ),
                ),
            ]),
            const SizedBox(height: 14),
            ListTile(
              contentPadding: EdgeInsets.zero,
              leading: const Icon(Icons.grid_view_rounded, color: K.red),
              title: Text(T.of('online_shop'), style: const TextStyle(fontWeight: FontWeight.w700)),
              onTap: onCatalog,
            ),
            ListTile(
              contentPadding: EdgeInsets.zero,
              leading: const Icon(Icons.logout, color: K.red),
              title: Text(T.of('to_menu'), style: const TextStyle(fontWeight: FontWeight.w700)),
              onTap: onExit,
            ),
          ]),
        ),
      );
}

