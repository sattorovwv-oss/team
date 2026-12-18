import 'dart:collection';
import 'dart:math' as math;
import 'package:flutter/painting.dart';

import '../models.dart';
import '../theme.dart';

/// Маленький программный 3D-рендер на Canvas: без WebGPU/OpenGL,
/// работает на любом телефоне. Мир: X — вправо, Y — «вниз по плану», Z — вверх.

class V3 {
  final double x, y, z;
  const V3(this.x, this.y, this.z);
  V3 operator +(V3 o) => V3(x + o.x, y + o.y, z + o.z);
  V3 operator -(V3 o) => V3(x - o.x, y - o.y, z - o.z);
  V3 operator *(double k) => V3(x * k, y * k, z * k);
  double dot(V3 o) => x * o.x + y * o.y + z * o.z;
  V3 cross(V3 o) => V3(y * o.z - z * o.y, z * o.x - x * o.z, x * o.y - y * o.x);
  double get len => math.sqrt(x * x + y * y + z * z);
  V3 get n {
    final l = len;
    return l == 0 ? this : V3(x / l, y / l, z / l);
  }

  static V3 lerp(V3 a, V3 b, double t) => a + (b - a) * t;
}

const _up = V3(0, 0, 1);
const near = 0.12;

class Cam {
  final V3 eye, f, r, u;
  final double focal;
  final Offset c;

  Cam._(this.eye, this.f, this.r, this.u, this.focal, this.c);

  /// yaw = 0 смотрит на «север» (−Y), pitch < 0 — вниз.
  factory Cam(V3 eye, double yaw, double pitch, Size size, {double fov = 1.0}) {
    final cp = math.cos(pitch);
    final f = V3(math.sin(yaw) * cp, -math.cos(yaw) * cp, math.sin(pitch)).n;
    var r = _up.cross(f);
    if (r.len < 1e-6) r = const V3(1, 0, 0);
    r = r.n;
    final u = f.cross(r).n;
    final focal = (size.height / 2) / math.tan(fov / 2);
    return Cam._(eye, f, r, u, focal, Offset(size.width / 2, size.height / 2));
  }

  static V3 forward(double yaw, double pitch) {
    final cp = math.cos(pitch);
    return V3(math.sin(yaw) * cp, -math.cos(yaw) * cp, math.sin(pitch));
  }

  V3 toCam(V3 p) {
    final v = p - eye;
    return V3(v.dot(r), v.dot(u), v.dot(f));
  }

  Offset proj(V3 c) => Offset(this.c.dx + focal * c.x / c.z, this.c.dy - focal * c.y / c.z);

  /// Обрезка полигона ближней плоскостью (Сазерленд — Ходжмен) и проекция.
  List<Offset>? projectPoly(List<V3> world) {
    final cs = [for (final p in world) toCam(p)];
    var allIn = true, allOut = true;
    for (final p in cs) {
      if (p.z >= near) {
        allOut = false;
      } else {
        allIn = false;
      }
    }
    if (allOut) return null;
    List<V3> pts = cs;
    if (!allIn) {
      final out = <V3>[];
      for (var i = 0; i < cs.length; i++) {
        final a = cs[i], b = cs[(i + 1) % cs.length];
        final ain = a.z >= near, bin = b.z >= near;
        if (ain) out.add(a);
        if (ain != bin) {
          final t = (near - a.z) / (b.z - a.z);
          out.add(V3.lerp(a, b, t));
        }
      }
      if (out.length < 3) return null;
      pts = out;
    }
    return [for (final p in pts) proj(p)];
  }

  (Offset, Offset)? projectSeg(V3 a, V3 b) {
    var ca = toCam(a), cb = toCam(b);
    if (ca.z < near && cb.z < near) return null;
    if (ca.z < near) ca = V3.lerp(ca, cb, (near - ca.z) / (cb.z - ca.z));
    if (cb.z < near) cb = V3.lerp(cb, ca, (near - cb.z) / (ca.z - cb.z));
    return (proj(ca), proj(cb));
  }
}

/// Объёмный блок сцены (стеллаж, стол, касса...).
class Piece {
  final double x, y, w, h, z0, z1;
  final Color side, top;
  final int? sectionId;
  final String kind; // gondola, table, freezer, till, scale, mat, wall
  /// какие торцы рисовать (для разбитых на части длинных стеллажей)
  final bool capW, capE, capN, capS;
  final bool obstacle;
  Piece(this.x, this.y, this.w, this.h, this.z0, this.z1, this.side, this.top, this.sectionId, this.kind,
      {this.capW = true, this.capE = true, this.capN = true, this.capS = true, this.obstacle = true});
  Rect get rect => Rect.fromLTWH(x, y, w, h);
}

class Sign {
  final int sectionId;
  final V3 pos;
  final String text;
  final Color color;
  Sign(this.sectionId, this.pos, this.text, this.color);
}

class Face {
  final List<V3> pts;
  final Color color;
  final int? sectionId;
  final double d2;
  final bool shelves;
  final Piece piece;
  Face(this.pts, this.color, this.sectionId, this.d2, this.shelves, this.piece);
}

Color shade(Color c, double k) {
  final hsl = HSLColor.fromColor(c);
  return hsl.withLightness((hsl.lightness * k).clamp(0.0, 1.0)).toColor();
}

Color tint(Color c, double amt) => Color.lerp(c, const Color(0xFFFFFFFF), amt)!;

class Scene {
  final double width, height;
  final List<Piece> pieces;
  final List<Sign> signs;
  final Map<int, Section> sections;
  final Offset entrance;
  final Offset? checkoutPoint;
  late final Grid grid;

  Scene._(this.width, this.height, this.pieces, this.signs, this.sections, this.entrance, this.checkoutPoint) {
    grid = Grid(this);
  }

  static const _produce = {'mevalar', 'sabzavotlar'};
  static const _freezers = {'muzlatilgan', 'gosht'};

  factory Scene.build(StoreMap m) {
    final pieces = <Piece>[];
    final signs = <Sign>[];
    final W = m.width, H = m.height;
    Offset entrance = Offset(3, H - 1);
    Offset? checkout;

    for (final s in m.sections) {
      final col = K.hex(s.color, K.red);
      switch (s.type) {
        case 'entrance':
          pieces.add(Piece(s.x, s.y, s.w, s.h, 0, 0.015, const Color(0xFF8A1218), K.red, s.id, 'mat', obstacle: false));
          entrance = Offset(s.x + s.w / 2, s.y + s.h / 2);
          signs.add(Sign(s.id, V3(s.x + s.w / 2, s.y + s.h / 2, 2.6), s.name.t, K.red));
          break;
        case 'checkout':
          checkout = Offset(s.x + s.w / 2, s.y + s.h / 2);
          final n = math.max(1, (s.w / 3).floor());
          final lane = s.w / n;
          for (var i = 0; i < n; i++) {
            final x = s.x + i * lane + 0.35;
            pieces.add(Piece(x, s.y + 0.15, 1.1, s.h - 0.3, 0, 0.92, K.rail, const Color(0xFF1E1E22), s.id, 'till'));
            // экран кассы
            pieces.add(Piece(x + 0.35, s.y + 0.5, 0.4, 0.08, 0.92, 1.35, K.railD, col, s.id, 'screen', obstacle: false));
          }
          signs.add(Sign(s.id, V3(s.x + s.w / 2, s.y + s.h / 2, 2.6), s.name.t, col));
          break;
        case 'scale':
          pieces.add(Piece(s.x + .1, s.y + .1, s.w - .2, s.h - .2, 0, 1.05, const Color(0xFFE8E8EA), const Color(0xFFBFC4C9), s.id, 'scale'));
          signs.add(Sign(s.id, V3(s.x + s.w / 2, s.y + s.h / 2, 1.9), s.name.t, K.rail));
          break;
        default:
          final kind = _produce.contains(s.slug) ? 'table' : (_freezers.contains(s.slug) ? 'freezer' : 'gondola');
          final z1 = kind == 'table' ? 0.85 : (kind == 'freezer' ? 0.95 : 1.8);
          _rows(s, kind, z1, col, pieces);
          signs.add(Sign(s.id, V3(s.x + s.w / 2, s.y + s.h / 2, z1 + 0.75), s.name.t, col));
      }
    }

    // стены: светлые, с красной полосой как в магазине
    const wallH = 3.0;
    const wallC = Color(0xFFF1E9DA);
    void wall(double x, double y, double w, double h) {
      // разбиваем на куски по 2 м — для корректной сортировки по глубине
      final horiz = w > h;
      final len = horiz ? w : h;
      final n = (len / 2).ceil();
      for (var i = 0; i < n; i++) {
        final a = i * len / n, b = (i + 1) * len / n;
        pieces.add(horiz
            ? Piece(x + a, y, b - a, h, 0, wallH, wallC, wallC, null, 'wall', capW: i == 0, capE: i == n - 1)
            : Piece(x, y + a, w, b - a, 0, wallH, wallC, wallC, null, 'wall', capN: i == 0, capS: i == n - 1));
      }
    }

    const t = 0.25;
    wall(-t, -t, W + 2 * t, t); // север
    wall(-t, 0, t, H); // запад
    wall(W, 0, t, H); // восток
    // юг: проём на месте входа
    final entSec = m.byType('entrance');
    final gapA = entSec?.x ?? 0, gapB = (entSec?.x ?? 0) + (entSec?.w ?? 6);
    if (gapA > 0) wall(-t, H, gapA + t, t);
    if (gapB < W) wall(gapB, H, W - gapB + t, t);

    return Scene._(W, H, pieces, signs, {for (final s in m.sections) s.id: s}, entrance, checkout);
  }

  /// Зона превращается в ряды стеллажей с проходами между ними.
  static void _rows(Section s, String kind, double z1, Color col, List<Piece> out) {
    final horiz = s.w >= s.h;
    final along = horiz ? s.w : s.h; // длина ряда
    final across = horiz ? s.h : s.w; // глубина зоны
    final thick = kind == 'table' ? 1.3 : 0.9;
    final n = math.max(1, ((across + 1.1) / (thick + 1.1)).floor());
    final positions = <double>[];
    if (n == 1) {
      final tt = math.min(across - 0.2, thick);
      positions.add((across - tt) / 2);
    } else {
      final span = across - 0.2 - thick;
      for (var i = 0; i < n; i++) {
        positions.add(0.1 + span * i / (n - 1));
      }
    }
    final tt = n == 1 ? math.min(across - 0.2, thick) : thick;
    final sideC = kind == 'gondola' ? tint(col, .15) : (kind == 'freezer' ? const Color(0xFFE9EEF2) : const Color(0xFF9C7A54));
    final topC = kind == 'freezer' ? tint(col, .55) : (kind == 'table' ? tint(col, .1) : tint(col, .45));
    final len = along - 0.4;
    final chunks = math.max(1, (len / 2.2).ceil());
    for (final p in positions) {
      for (var c = 0; c < chunks; c++) {
        final a = 0.2 + c * len / chunks, b = 0.2 + (c + 1) * len / chunks;
        final first = c == 0, last = c == chunks - 1;
        out.add(horiz
            ? Piece(s.x + a, s.y + p, b - a, tt, 0, z1, sideC, topC, s.id, kind, capW: first, capE: last)
            : Piece(s.x + p, s.y + a, tt, b - a, 0, z1, sideC, topC, s.id, kind, capN: first, capS: last));
      }
    }
  }

  // ---------------------------------------------------------------- геометрия

  static const _light = V3(0.45, -0.35, 0.82);

  /// Собирает видимые грани, отсортированные от дальних к ближним.
  List<Face> faces(Cam cam) {
    final out = <Face>[];
    final e = cam.eye;
    final mid = V3(width / 2, height / 2, 0);
    void add(Piece p, List<V3> pts, V3 normal, Color base, {bool shelves = false}) {
      final c = (pts[0] + pts[2]) * 0.5;
      if (normal.dot(e - c) <= 0) return; // back-face culling
      // у стен рисуем только внутреннюю сторону — снаружи они не загораживают зал
      if (p.kind == 'wall' && normal.z == 0 && normal.dot(mid - c) < 0) return;
      final lit = 0.62 + 0.38 * math.max(0, normal.dot(_light.n));
      final d = c - e;
      out.add(Face(pts, shade(base, lit), p.sectionId, d.dot(d), shelves, p));
    }

    for (final p in pieces) {
      final x0 = p.x, x1 = p.x + p.w, y0 = p.y, y1 = p.y + p.h, z0 = p.z0, z1 = p.z1;
      final sh = p.kind == 'gondola';
      // верх
      add(p, [V3(x0, y0, z1), V3(x1, y0, z1), V3(x1, y1, z1), V3(x0, y1, z1)], const V3(0, 0, 1), p.top);
      if (p.kind == 'mat') continue;
      final longX = p.w >= p.h;
      if (p.capN) add(p, [V3(x0, y0, z0), V3(x1, y0, z0), V3(x1, y0, z1), V3(x0, y0, z1)], const V3(0, -1, 0), p.side, shelves: sh && longX);
      if (p.capS) add(p, [V3(x1, y1, z0), V3(x0, y1, z0), V3(x0, y1, z1), V3(x1, y1, z1)], const V3(0, 1, 0), p.side, shelves: sh && longX);
      if (p.capW) add(p, [V3(x0, y1, z0), V3(x0, y0, z0), V3(x0, y0, z1), V3(x0, y1, z1)], const V3(-1, 0, 0), p.side, shelves: sh && !longX);
      if (p.capE) add(p, [V3(x1, y0, z0), V3(x1, y1, z0), V3(x1, y1, z1), V3(x1, y0, z1)], const V3(1, 0, 0), p.side, shelves: sh && !longX);
    }
    out.sort((a, b) => b.d2.compareTo(a.d2));
    return out;
  }

  // ---------------------------------------------------------------- коллизии / навигация

  bool blocked(double x, double y, [double r = 0.28]) {
    if (x < r || y < r || x > width - r || y > height + 1.5 - r) return true;
    if (y > height - r) {
      // за пределами пола можно стоять только в проёме входа
      final ent = sections.values.where((s) => s.type == 'entrance');
      if (ent.isEmpty || !ent.any((s) => x > s.x + r && x < s.x + s.w - r)) return true;
    }
    for (final p in pieces) {
      if (!p.obstacle || p.kind == 'wall') continue;
      if (x > p.x - r && x < p.x + p.w + r && y > p.y - r && y < p.y + p.h + r) return true;
    }
    return false;
  }

  /// Ближайшая секция, у которой стоит покупатель.
  Section? nearSection(double x, double y, {double reach = 1.3}) {
    Section? best;
    var bd = reach;
    for (final p in pieces) {
      if (p.sectionId == null || p.kind == 'mat' || p.kind == 'screen') continue;
      final dx = math.max(0.0, math.max(p.x - x, x - (p.x + p.w)));
      final dy = math.max(0.0, math.max(p.y - y, y - (p.y + p.h)));
      final d = math.sqrt(dx * dx + dy * dy);
      if (d < bd) {
        bd = d;
        best = sections[p.sectionId];
      }
    }
    return best;
  }

  List<Offset> route(List<Offset> stops) {
    final out = <Offset>[];
    for (var i = 0; i + 1 < stops.length; i++) {
      final seg = grid.path(stops[i], stops[i + 1]);
      if (seg.isEmpty) continue;
      if (out.isNotEmpty) seg.removeAt(0);
      out.addAll(seg);
    }
    return out;
  }
}

/// Сетка 0.5 м для поиска пути (BFS + «натягивание нити»).
class Grid {
  static const cell = 0.5;
  final Scene s;
  late final int nx, ny;
  late final List<bool> block;

  Grid(this.s) {
    nx = (s.width / cell).ceil();
    ny = (s.height / cell).ceil();
    block = List.filled(nx * ny, false);
    for (var j = 0; j < ny; j++) {
      for (var i = 0; i < nx; i++) {
        final x = (i + .5) * cell, y = (j + .5) * cell;
        block[j * nx + i] = _hit(x, y, 0.3);
      }
    }
  }

  bool _hit(double x, double y, double r) {
    for (final p in s.pieces) {
      if (!p.obstacle || p.kind == 'wall') continue;
      if (x > p.x - r && x < p.x + p.w + r && y > p.y - r && y < p.y + p.h + r) return true;
    }
    return false;
  }

  (int, int) _cellOf(Offset o) => ((o.dx / cell).floor().clamp(0, nx - 1), (o.dy / cell).floor().clamp(0, ny - 1));
  Offset _center(int i, int j) => Offset((i + .5) * cell, (j + .5) * cell);

  /// ближайшая свободная клетка (если точка внутри стеллажа)
  (int, int) _free(int i, int j) {
    if (!block[j * nx + i]) return (i, j);
    final seen = <int>{j * nx + i};
    final q = Queue<(int, int)>()..add((i, j));
    while (q.isNotEmpty) {
      final (a, b) = q.removeFirst();
      for (final (dx, dy) in const [(1, 0), (-1, 0), (0, 1), (0, -1)]) {
        final x = a + dx, y = b + dy;
        if (x < 0 || y < 0 || x >= nx || y >= ny) continue;
        final k = y * nx + x;
        if (!seen.add(k)) continue;
        if (!block[k]) return (x, y);
        q.add((x, y));
      }
    }
    return (i, j);
  }

  List<Offset> path(Offset from, Offset to) {
    var (si, sj) = _cellOf(Offset(from.dx, math.min(from.dy, s.height - 0.01)));
    var (ti, tj) = _cellOf(to);
    (si, sj) = _free(si, sj);
    (ti, tj) = _free(ti, tj);
    final start = sj * nx + si, goal = tj * nx + ti;
    final prev = List<int>.filled(nx * ny, -2);
    prev[start] = -1;
    final q = Queue<int>()..add(start);
    const dirs = [(1, 0), (-1, 0), (0, 1), (0, -1), (1, 1), (1, -1), (-1, 1), (-1, -1)];
    while (q.isNotEmpty) {
      final k = q.removeFirst();
      if (k == goal) break;
      final i = k % nx, j = k ~/ nx;
      for (final (dx, dy) in dirs) {
        final x = i + dx, y = j + dy;
        if (x < 0 || y < 0 || x >= nx || y >= ny) continue;
        final n = y * nx + x;
        if (prev[n] != -2 || block[n]) continue;
        if (dx != 0 && dy != 0 && (block[j * nx + x] || block[y * nx + i])) continue;
        prev[n] = k;
        q.add(n);
      }
    }
    if (prev[goal] == -2) return [];
    final cells = <Offset>[];
    for (var k = goal; k != -1; k = prev[k]) {
      cells.add(_center(k % nx, k ~/ nx));
    }
    final raw = cells.reversed.toList();
    if (from.dy > s.height) raw.insert(0, from);
    return _smooth(raw);
  }

  bool _clear(Offset a, Offset b) {
    final d = (b - a).distance;
    final n = math.max(1, (d / 0.15).ceil());
    for (var i = 0; i <= n; i++) {
      final p = Offset.lerp(a, b, i / n)!;
      if (p.dy >= s.height) continue;
      final (ci, cj) = _cellOf(p);
      if (block[cj * nx + ci]) return false;
    }
    return true;
  }

  List<Offset> _smooth(List<Offset> pts) {
    if (pts.length < 3) return pts;
    final out = [pts.first];
    var i = 0;
    while (i < pts.length - 1) {
      var j = pts.length - 1;
      while (j > i + 1 && !_clear(pts[i], pts[j])) {
        j--;
      }
      out.add(pts[j]);
      i = j;
    }
    return out;
  }
}
