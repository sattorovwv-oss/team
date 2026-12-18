import 'dart:math' as math;

import 'package:flutter/material.dart';

import '../theme.dart';
import 'engine.dart';

class HitRegion {
  final Path path;
  final int sectionId;
  HitRegion(this.path, this.sectionId);
}

class StorePainter extends CustomPainter {
  final Scene scene;
  final Cam Function(Size) camera;
  final bool walk;
  final List<Offset> route;
  final Offset? target;
  final Offset? player;
  final double playerYaw;
  final int? highlight;
  final double time;
  final List<HitRegion> hits;
  static final _text = <String, TextPainter>{};

  StorePainter({
    required this.scene,
    required this.camera,
    required this.walk,
    required this.route,
    required this.target,
    required this.player,
    required this.playerYaw,
    required this.highlight,
    required this.time,
    required this.hits,
  });

  @override
  void paint(Canvas canvas, Size size) {
    hits.clear();
    final cam = camera(size);
    final rect = Offset.zero & size;
    // фон: снаружи ночь (как на сайте), внутри — светлый потолок
    canvas.drawRect(
      rect,
      Paint()
        ..shader = LinearGradient(
          begin: Alignment.topCenter,
          end: Alignment.bottomCenter,
          colors: walk ? const [Color(0xFFF7F3EC), Color(0xFFE2D8C6)] : const [K.night, Color(0xFF2E2A28)],
        ).createShader(rect),
    );
    if (walk) _ceilingLights(canvas, cam);

    // пол
    final floor = cam.projectPoly([V3(0, 0, 0), V3(scene.width, 0, 0), V3(scene.width, scene.height, 0), V3(0, scene.height, 0)]);
    if (floor != null) canvas.drawPath(Path()..addPolygon(floor, true), Paint()..color = const Color(0xFFEDE5D6));
    final ent = scene.sections.values.where((s) => s.type == 'entrance');
    for (final s in ent) {
      // уличная площадка перед входом
      final p = cam.projectPoly([V3(s.x - 1, scene.height, 0), V3(s.x + s.w + 1, scene.height, 0), V3(s.x + s.w + 1, scene.height + 2, 0), V3(s.x - 1, scene.height + 2, 0)]);
      if (p != null) canvas.drawPath(Path()..addPolygon(p, true), Paint()..color = const Color(0xFF8E8A86));
    }
    final grid = Paint()
      ..color = const Color(0xFFD9CDB8)
      ..strokeWidth = 1;
    for (var x = 1.0; x < scene.width; x += 1) {
      final s = cam.projectSeg(V3(x, 0, 0), V3(x, scene.height, 0));
      if (s != null) canvas.drawLine(s.$1, s.$2, grid);
    }
    for (var y = 1.0; y < scene.height; y += 1) {
      final s = cam.projectSeg(V3(0, y, 0), V3(scene.width, y, 0));
      if (s != null) canvas.drawLine(s.$1, s.$2, grid);
    }

    _route(canvas, cam);
    if (target != null) _ring(canvas, cam, target!, K.red);
    if (route.length > 1 && scene.checkoutPoint != null) _ring(canvas, cam, route.last, K.green);

    // объекты
    final faces = scene.faces(cam);
    final edge = Paint()
      ..style = PaintingStyle.stroke
      ..strokeWidth = 1
      ..color = Colors.black.withValues(alpha: .18);
    for (final f in faces) {
      final pts = cam.projectPoly(f.pts);
      if (pts == null) continue;
      final path = Path()..addPolygon(pts, true);
      var color = f.color;
      if (highlight != null && f.sectionId == highlight) color = Color.lerp(color, K.yellow, .45)!;
      canvas.drawPath(path, Paint()..color = color);
      if (f.shelves) _shelves(canvas, cam, f);
      if (f.piece.kind != 'wall') canvas.drawPath(path, edge);
      if (f.piece.kind == 'wall') _wallBand(canvas, cam, f);
      if (f.sectionId != null) hits.add(HitRegion(path, f.sectionId!));
    }

    if (target != null) _pin(canvas, cam, target!);
    if (player != null && !walk) _player(canvas, cam);
    _signs(canvas, cam, size);
  }

  void _ceilingLights(Canvas canvas, Cam cam) {
    final p = Paint()..color = Colors.white;
    for (var x = 4.0; x < scene.width; x += 8) {
      for (var y = 3.0; y < scene.height; y += 6) {
        final q = cam.projectPoly([V3(x - 1.5, y - .25, 3.4), V3(x + 1.5, y - .25, 3.4), V3(x + 1.5, y + .25, 3.4), V3(x - 1.5, y + .25, 3.4)]);
        if (q != null) canvas.drawPath(Path()..addPolygon(q, true), p);
      }
    }
  }

  void _wallBand(Canvas canvas, Cam cam, Face f) {
    if (f.pts.length != 4 || f.pts[0].z != 0) return;
    final a = f.pts[0], b = f.pts[1];
    V3 at(V3 p, double z) => V3(p.x, p.y, z);
    final q = cam.projectPoly([at(a, 2.25), at(b, 2.25), at(b, 2.7), at(a, 2.7)]);
    if (q != null) canvas.drawPath(Path()..addPolygon(q, true), Paint()..color = K.red);
  }

  void _shelves(Canvas canvas, Cam cam, Face f) {
    final a = f.pts[0], b = f.pts[1];
    final top = f.pts[2].z;
    V3 at(double s, double z) => V3(a.x + (b.x - a.x) * s, a.y + (b.y - a.y) * s, z);
    final levels = [0.12, 0.55, 0.98, 1.41];
    final near = f.d2 < 150;
    if (near) {
      // товары на полках
      final len = math.sqrt((b.x - a.x) * (b.x - a.x) + (b.y - a.y) * (b.y - a.y));
      final n = math.max(1, (len / 0.32).round());
      final base = HSLColor.fromColor(f.piece.top);
      for (var l = 0; l < levels.length; l++) {
        final z0 = levels[l] + 0.03, z1 = math.min(levels[l] + 0.33, top - 0.05);
        if (z1 <= z0) continue;
        for (var i = 0; i < n; i++) {
          final h = ((f.sectionId ?? 0) * 37 + i * 53 + l * 91) % 7;
          final c = base.withHue((base.hue + h * 22 - 60) % 360).withSaturation(.55).withLightness(.42 + (h % 3) * .1).toColor();
          final s0 = (i + .08) / n, s1 = (i + .92) / n;
          final zt = z1 - ((h % 2) * .07);
          final q = cam.projectPoly([at(s0, z0), at(s1, z0), at(s1, zt), at(s0, zt)]);
          if (q != null) canvas.drawPath(Path()..addPolygon(q, true), Paint()..color = c);
        }
      }
    }
    final shelf = Paint()
      ..color = const Color(0xFFB9B3AA)
      ..strokeWidth = near ? 2.5 : 1.2;
    for (final z in levels) {
      if (z >= top) continue;
      final s = cam.projectSeg(at(0, z), at(1, z));
      if (s != null) canvas.drawLine(s.$1, s.$2, shelf);
    }
  }

  void _route(Canvas canvas, Cam cam) {
    if (route.length < 2) return;
    final fill = Paint()..color = K.red.withValues(alpha: .85);
    const w = 0.16, z = 0.02;
    for (var i = 0; i + 1 < route.length; i++) {
      final a = route[i], b = route[i + 1];
      final d = b - a;
      final l = d.distance;
      if (l < 1e-3) continue;
      final nx = -d.dy / l * w, ny = d.dx / l * w;
      final q = cam.projectPoly([V3(a.dx + nx, a.dy + ny, z), V3(b.dx + nx, b.dy + ny, z), V3(b.dx - nx, b.dy - ny, z), V3(a.dx - nx, a.dy - ny, z)]);
      if (q != null) canvas.drawPath(Path()..addPolygon(q, true), fill);
    }
    // бегущие стрелки
    final dot = Paint()..color = Colors.white;
    var acc = -(time * 1.6 % 1.0);
    for (var i = 0; i + 1 < route.length; i++) {
      final a = route[i], b = route[i + 1];
      final l = (b - a).distance;
      while (acc < l) {
        if (acc >= 0) {
          final p = Offset.lerp(a, b, acc / l)!;
          final c = cam.toCam(V3(p.dx, p.dy, 0.03));
          if (c.z > near) canvas.drawCircle(cam.proj(c), (cam.focal * 0.06 / c.z).clamp(1.5, 7), dot);
        }
        acc += 1.0;
      }
      acc -= l;
    }
  }

  void _ring(Canvas canvas, Cam cam, Offset at, Color color) {
    final r = 0.45 + 0.15 * math.sin(time * 4);
    final pts = [for (var i = 0; i < 24; i++) V3(at.dx + r * math.cos(i / 24 * math.pi * 2), at.dy + r * math.sin(i / 24 * math.pi * 2), 0.025)];
    final q = cam.projectPoly(pts);
    if (q != null) {
      canvas.drawPath(Path()..addPolygon(q, true), Paint()..color = color.withValues(alpha: .25));
      canvas.drawPath(
          Path()..addPolygon(q, true),
          Paint()
            ..style = PaintingStyle.stroke
            ..strokeWidth = 3
            ..color = color);
    }
  }

  void _pin(Canvas canvas, Cam cam, Offset at) {
    final bob = 0.12 * math.sin(time * 3);
    final base = cam.toCam(V3(at.dx, at.dy, 0));
    final head = cam.toCam(V3(at.dx, at.dy, 2.4 + bob));
    if (base.z < near || head.z < near) return;
    final b = cam.proj(base), h = cam.proj(head);
    canvas.drawLine(
        b,
        h,
        Paint()
          ..color = K.red
          ..strokeWidth = 3);
    final r = (cam.focal * 0.32 / head.z).clamp(9.0, 30.0);
    canvas.drawCircle(h + const Offset(0, 2), r, Paint()..color = Colors.black26);
    canvas.drawCircle(h, r, Paint()..color = K.red);
    canvas.drawCircle(h, r * .42, Paint()..color = Colors.white);
  }

  void _player(Canvas canvas, Cam cam) {
    final p = player!;
    final c = cam.toCam(V3(p.dx, p.dy, 0.05));
    if (c.z < near) return;
    final f = Cam.forward(playerYaw, 0);
    final tip = cam.toCam(V3(p.dx + f.x * 0.9, p.dy + f.y * 0.9, 0.05));
    final o = cam.proj(c);
    final r = (cam.focal * 0.3 / c.z).clamp(6.0, 18.0);
    if (tip.z > near) {
      final t = cam.proj(tip);
      final dir = (t - o);
      final n = Offset(-dir.dy, dir.dx) / (dir.distance + 1e-6) * r;
      canvas.drawPath(Path()..addPolygon([t, o + n, o - n], true), Paint()..color = const Color(0xFF2F80ED).withValues(alpha: .35));
    }
    canvas.drawCircle(o, r + 3, Paint()..color = Colors.white);
    canvas.drawCircle(o, r, Paint()..color = const Color(0xFF2F80ED));
  }

  void _signs(Canvas canvas, Cam cam, Size size) {
    final items = <(double, Sign, V3)>[];
    for (final s in scene.signs) {
      final c = cam.toCam(s.pos);
      if (c.z < near + 0.3) continue;
      if (walk && (c.z > 22 || c.z < 2.2)) continue;
      items.add((c.z, s, c));
    }
    items.sort((a, b) => b.$1.compareTo(a.$1));
    for (final (z, s, c) in items) {
      final o = cam.proj(c);
      if (!(Offset.zero & size).inflate(80).contains(o)) continue;
      final k = (cam.focal * 0.028 / z).clamp(0.45, walk ? 1.0 : 1.15);
      final tp = _text.putIfAbsent(
          s.text,
          () => TextPainter(
                text: TextSpan(text: s.text, style: const TextStyle(fontFamily: 'Rubik', color: Colors.white, fontSize: 15, fontWeight: FontWeight.w700)),
                textDirection: TextDirection.ltr,
                maxLines: 1,
              )..layout(maxWidth: 260));
      canvas.save();
      canvas.translate(o.dx, o.dy);
      canvas.scale(k);
      final r = Rect.fromCenter(center: Offset.zero, width: tp.width + 20, height: tp.height + 10);
      final rr = RRect.fromRectAndRadius(r, const Radius.circular(8));
      final hl = highlight == s.sectionId;
      canvas.drawRRect(rr.shift(const Offset(0, 2)), Paint()..color = Colors.black26);
      canvas.drawRRect(rr, Paint()..color = hl ? K.yellow : shade(s.color, .8));
      if (hl) {
        final tp2 = TextPainter(
          text: TextSpan(text: s.text, style: const TextStyle(fontFamily: 'Rubik', color: K.ink, fontSize: 15, fontWeight: FontWeight.w800)),
          textDirection: TextDirection.ltr,
          maxLines: 1,
        )..layout(maxWidth: 260);
        tp2.paint(canvas, Offset(-tp2.width / 2, -tp2.height / 2));
      } else {
        tp.paint(canvas, Offset(-tp.width / 2, -tp.height / 2));
      }
      canvas.restore();
      final m = Matrix4.identity()
        ..translateByDouble(o.dx, o.dy, 0, 1)
        ..scaleByDouble(k, k, 1, 1);
      hits.add(HitRegion((Path()..addRRect(rr)).transform(m.storage), s.sectionId));
    }
  }

  @override
  bool shouldRepaint(covariant CustomPainter oldDelegate) => true;
}

/// Мини-карта (план магазина сверху) — как клавиша M на сайте.
class MiniMapPainter extends CustomPainter {
  final Scene scene;
  final Offset? player;
  final double yaw;
  final List<Offset> route;
  final Offset? target;
  MiniMapPainter(this.scene, this.player, this.yaw, this.route, this.target);

  @override
  void paint(Canvas canvas, Size size) {
    final k = math.min(size.width / scene.width, size.height / (scene.height + 1));
    canvas.save();
    canvas.translate((size.width - scene.width * k) / 2, (size.height - (scene.height + 1) * k) / 2);
    canvas.scale(k);
    canvas.drawRect(Rect.fromLTWH(0, 0, scene.width, scene.height), Paint()..color = const Color(0xFFEDE5D6));
    for (final p in scene.pieces) {
      if (p.kind == 'wall' || p.kind == 'screen') continue;
      canvas.drawRect(p.rect, Paint()..color = p.kind == 'mat' ? K.red : p.top);
    }
    if (route.length > 1) {
      canvas.drawPath(
          Path()..addPolygon(route, false),
          Paint()
            ..style = PaintingStyle.stroke
            ..strokeWidth = .5
            ..color = K.red);
    }
    if (target != null) canvas.drawCircle(target!, .8, Paint()..color = K.red);
    if (player != null) {
      final f = Cam.forward(yaw, 0);
      final t = player! + Offset(f.x, f.y) * 2.2;
      final n = Offset(-f.y, f.x) * .9;
      canvas.drawPath(Path()..addPolygon([t, player! + n, player! - n], true), Paint()..color = const Color(0xFF2F80ED).withValues(alpha: .5));
      canvas.drawCircle(player!, .8, Paint()..color = const Color(0xFF2F80ED));
    }
    canvas.restore();
  }

  @override
  bool shouldRepaint(covariant CustomPainter oldDelegate) => true;
}
