import 'dart:async';
import 'dart:math' as math;

import 'package:flutter/material.dart';
import 'package:flutter/scheduler.dart';
import 'package:provider/provider.dart';
import 'package:sensors_plus/sensors_plus.dart';

import '../i18n.dart';
import '../models.dart';
import '../state.dart';
import '../store3d/engine.dart';
import '../store3d/painter.dart';
import '../theme.dart';
import '../widgets.dart';
import 'cart.dart';
import 'catalog.dart';
import 'kassa.dart';
import 'game_hud.dart';

enum ViewMode { orbit, top, walk }

class StoreMapScreen extends StatefulWidget {
  /// Если задан — показываем «Qayerda?» и путь до товара.
  final Product? findProduct;

  /// Игра: сразу прогулка от первого лица + панель «Идти / Смотреть / Взять товар».
  final bool game;
  const StoreMapScreen({super.key, this.findProduct, this.game = false});

  @override
  State<StoreMapScreen> createState() => _StoreMapScreenState();
}

class _StoreMapScreenState extends State<StoreMapScreen> with SingleTickerProviderStateMixin {
  Scene? scene;
  Object? error;
  late final Ticker ticker;
  Duration last = Duration.zero;
  double time = 0;
  Size size = const Size(400, 800);

  ViewMode mode = ViewMode.orbit;
  // орбитальная камера: текущие и целевые значения
  Offset ctr = const Offset(20, 14), ctrG = const Offset(20, 14);
  double yaw = 0, yawG = 0, pitch = -0.95, pitchG = -0.95, dist = 60, distG = 60;
  // прогулка
  Offset pos = const Offset(3, 25);
  double wYaw = 0, wPitch = -0.1;
  Offset joy = Offset.zero;
  bool miniBig = false;
  bool walkHold = false;

  ProductLocation? loc;
  List<Offset> route = [];
  Offset? routeFrom;
  double routeAge = 0;
  int? highlight;
  Section? nearby;
  final hits = <HitRegion>[];
  double _lastScale = 1;

  @override
  void initState() {
    super.initState();
    ticker = createTicker(_tick)..start();
    _load();
  }

  @override
  void dispose() {
    _tiltSub?.cancel();
    ticker.dispose();
    super.dispose();
  }

  Future<void> _load() async {
    setState(() => error = null);
    final st = context.read<AppState>();
    try {
      final m = await st.loadMap();
      final sc = Scene.build(m);
      ProductLocation? l;
      if (widget.findProduct != null) l = await st.api.location(widget.findProduct!.id);
      if (!mounted) return;
      setState(() {
        scene = sc;
        ctr = ctrG = Offset(sc.width / 2, sc.height / 2);
        pos = Offset(sc.entrance.dx, sc.height - 1.2);
        loc = l;
        if (l != null) {
          highlight = l.section?.id;
          final stops = [sc.entrance, Offset(l.tx, l.ty), if (sc.checkoutPoint != null) Offset(l.cx, l.cy)];
          route = sc.route(stops);
          ctrG = Offset(l.tx, l.ty);
        }
        _fit(initial: true);
      });
      if (widget.game) _setMode(ViewMode.walk);
    } catch (e) {
      if (mounted) setState(() => error = e);
    }
  }

  double _fitDist({double pad = 2}) {
    final sc = scene;
    if (sc == null) return 60;
    const fov = 0.9;
    final aspect = size.width / math.max(1, size.height);
    final t = math.tan(fov / 2);
    return math.max((sc.width / 2 + pad) / (t * aspect), (sc.height / 2 + pad) / t);
  }

  void _fit({bool initial = false}) {
    if (mode == ViewMode.top) {
      pitchG = -1.53;
      yawG = 0;
      distG = _fitDist();
      if (loc == null) ctrG = Offset(scene!.width / 2, scene!.height / 2);
    } else if (mode == ViewMode.orbit) {
      pitchG = -0.9;
      distG = loc != null ? 24 : _fitDist() * 0.82;
      if (loc == null) ctrG = Offset(scene!.width / 2, scene!.height / 2 + 2);
    }
    if (initial) {
      ctr = ctrG;
      yaw = yawG;
      pitch = pitchG;
      dist = distG * 1.6;
    }
  }

  void _tick(Duration d) {
    final dt = math.min(0.05, (d - last).inMicroseconds / 1e6);
    last = d;
    time += dt;
    final k = 1 - math.exp(-dt * 9);
    ctr = Offset.lerp(ctr, ctrG, k)!;
    yaw += (yawG - yaw) * k;
    pitch += (pitchG - pitch) * k;
    dist += (distG - dist) * k;

    final sc = scene;
    if (sc != null && mode == ViewMode.walk) {
      if (tilt) wYaw += -_axis(tiltSide) * 1.9 * dt;
      final tiltJoy = tilt ? Offset(0, -_axis(tiltForward)) : Offset.zero;
      final j = joy != Offset.zero ? joy : (walkHold ? const Offset(0, -1) : tiltJoy);
      if (j != Offset.zero) {
        const speed = 2.6;
        final fx = math.sin(wYaw), fy = -math.cos(wYaw);
        final rx = math.cos(wYaw), ry = math.sin(wYaw);
        final mx = (fx * -j.dy + rx * j.dx) * speed * dt;
        final my = (fy * -j.dy + ry * j.dx) * speed * dt;
        var np = pos;
        if (!sc.blocked(np.dx + mx, np.dy)) np = Offset(np.dx + mx, np.dy);
        if (!sc.blocked(np.dx, np.dy + my)) np = Offset(np.dx, np.dy + my);
        pos = np;
      }
      final ns = sc.nearSection(pos.dx, pos.dy);
      if (ns?.id != nearby?.id) nearby = ns;
      routeAge += dt;
      if (loc != null && routeAge > 0.4 && (routeFrom == null || (routeFrom! - pos).distance > 0.8)) {
        routeAge = 0;
        routeFrom = pos;
        route = sc.route([pos, Offset(loc!.tx, loc!.ty), if (sc.checkoutPoint != null) Offset(loc!.cx, loc!.cy)]);
      }
    }
    if (mounted) setState(() {});
  }

  Cam _camera(Size s) {
    if (mode == ViewMode.walk) return Cam(V3(pos.dx, pos.dy, 1.6), wYaw, wPitch, s, fov: 1.15);
    final f = Cam.forward(yaw, pitch);
    final t = V3(ctr.dx, ctr.dy, 0);
    return Cam(t - f * dist, yaw, pitch, s, fov: 0.9);
  }

  void _setMode(ViewMode m) {
    setState(() {
      mode = m;
      if (m == ViewMode.walk) {
        if (scene != null && (scene!.blocked(pos.dx, pos.dy))) pos = Offset(scene!.entrance.dx, scene!.height - 1.2);
        if (route.length > 1) {
          final d = route[1] - route[0];
          wYaw = math.atan2(d.dx, -d.dy);
        }
        wPitch = -0.1;
        routeFrom = null;
      } else {
        _fit();
      }
    });
  }

  // ------------------------------------------------------------ жесты

  void _onScaleStart(ScaleStartDetails d) => _lastScale = 1;

  void _onScaleUpdate(ScaleUpdateDetails d) {
    final dx = d.focalPointDelta.dx, dy = d.focalPointDelta.dy;
    if (mode == ViewMode.walk) {
      wYaw += dx * 0.005;
      wPitch = (wPitch - dy * 0.004).clamp(-0.9, 0.5);
      return;
    }
    if (d.pointerCount >= 2) {
      final ratio = d.scale / _lastScale;
      _lastScale = d.scale;
      distG = (distG / ratio).clamp(6.0, 140.0);
      dist = (dist / ratio).clamp(6.0, 140.0);
      _pan(dx, dy);
    } else if (mode == ViewMode.top) {
      _pan(dx, dy);
    } else {
      yawG -= dx * 0.006;
      yaw = yawG;
      pitchG = (pitchG - dy * 0.004).clamp(-1.5, -0.22);
      pitch = pitchG;
    }
  }

  void _pan(double dx, double dy) {
    final cam = _camera(size);
    final k = dist / cam.focal;
    final r = Offset(math.cos(yaw), math.sin(yaw));
    final f = Offset(math.sin(yaw), -math.cos(yaw));
    final pitchK = 1 / math.max(0.35, math.sin(-pitch));
    final m = r * (-dx * k) + f * (dy * k * pitchK);
    final sc = scene!;
    final nc = ctrG + m;
    ctrG = Offset(nc.dx.clamp(0, sc.width), nc.dy.clamp(0, sc.height));
    ctr = ctrG;
  }

  void _onTap(TapUpDetails d) {
    for (final h in hits.reversed) {
      if (h.path.contains(d.localPosition)) {
        final s = scene!.sections[h.sectionId];
        if (s != null) _openSection(s);
        return;
      }
    }
  }

  void _openSection(Section s) {
    setState(() => highlight = s.id);
    if (s.type == 'entrance') return;
    if (s.type == 'checkout') {
      _payAtTill();
      return;
    }
    showModalBottomSheet(
      context: context,
      showDragHandle: true,
      isScrollControlled: true,
      backgroundColor: K.paper,
      builder: (_) => _SectionSheet(s),
    ).whenComplete(() {
      if (mounted && loc == null) setState(() => highlight = null);
    });
  }

  Future<void> _payAtTill() async {
    if (!await requireLogin(context)) return;
    if (!mounted) return;
    final st = context.read<AppState>();
    if (st.cart.items.isEmpty) {
      toast(context, T.of('cart_empty'));
      return;
    }
    Navigator.of(context).push(MaterialPageRoute(builder: (_) => const KassaScreen()));
  }

  /// «Взять товар»: у полки — её товары, у кассы — оплата, у весов — взвешивание.
  void _take() {
    final n = nearby;
    if (n == null) {
      toast(context, T.of('go_to_shelf'));
      return;
    }
    _openSection(n);
  }

  // ---------------- управление наклоном телефона
  bool tilt = false;
  StreamSubscription<AccelerometerEvent>? _tiltSub;
  List<double>? _g0; // положение телефона при включении (калибровка)
  List<double> _g = const [0, 9.8, 0];
  double tiltForward = 0, tiltSide = 0;

  /// Углы наклона относительно экрана: вперёд/назад и вбок (рад).
  (double, double) _angles(List<double> g) {
    final x = g[0], y = g[1], z = g[2];
    final landscape = x.abs() > y.abs();
    if (!landscape) return (math.atan2(z, y), math.atan2(x, math.sqrt(y * y + z * z)));
    final s = x.sign == 0 ? 1.0 : x.sign;
    return (math.atan2(z, s * x), math.atan2(-s * y, math.sqrt(x * x + z * z)));
  }

  void _toggleTilt() {
    if (tilt) {
      _tiltSub?.cancel();
      _tiltSub = null;
      setState(() {
        tilt = false;
        tiltForward = tiltSide = 0;
      });
      toast(context, T.of('tilt_off'));
      return;
    }
    _g0 = null;
    _tiltSub = accelerometerEventStream(samplingPeriod: SensorInterval.gameInterval).listen((e) {
      if (_g0 == null) {
        // первое значение — исходное положение телефона
        _g = [e.x, e.y, e.z];
        _g0 = _g;
        return;
      }
      // сглаживание (низкочастотный фильтр)
      const k = 0.2;
      _g = [_g[0] + (e.x - _g[0]) * k, _g[1] + (e.y - _g[1]) * k, _g[2] + (e.z - _g[2]) * k];
      final (f0, s0) = _angles(_g0!);
      final (f, sd) = _angles(_g);
      tiltForward = f - f0;
      tiltSide = sd - s0;
    }, onError: (_) {
      if (mounted) toast(context, T.of('tilt_na'), error: true);
    });
    setState(() => tilt = true);
    toast(context, T.of('tilt_on'));
  }

  static double _axis(double a, {double dead = 0.07, double full = 0.38}) {
    if (a.abs() < dead) return 0;
    return ((a.abs() - dead) / (full - dead)).clamp(0.0, 1.0) * a.sign;
  }

  void _settings() => showModalBottomSheet(
        context: context,
        showDragHandle: true,
        backgroundColor: K.paper,
        builder: (c) => GameSettingsSheet(
          onMode: (m) {
            Navigator.pop(c);
            _setMode(m);
          },
          onCatalog: () {
            Navigator.pop(c);
            Navigator.of(context).popUntil((r) => r.isFirst);
            context.read<AppState>().setInShell(true);
          },
          onExit: () {
            Navigator.pop(c);
            Navigator.of(context).pop();
          },
        ),
      );

  List<Widget> _gameHud(BuildContext context, Scene sc) {
    final mq = MediaQuery.of(context);
    // учитываем системные панели (в альбомной ориентации они сбоку)
    final pad = mq.padding.copyWith(left: math.max(mq.padding.left, mq.viewPadding.left), right: math.max(mq.padding.right, mq.viewPadding.right));
    final target = loc == null ? null : Offset(loc!.tx, loc!.ty);
    return [
      // тележка перед покупателем
      const Positioned(left: 0, right: 0, bottom: 0, child: IgnorePointer(child: TrolleyOverlay())),
      // круглая мини-карта
      Positioned(
        left: 12 + pad.left,
        top: pad.top + 8,
        child: GestureDetector(
          onTap: () => setState(() => miniBig = !miniBig),
          child: RoundMiniMap(scene: sc, pos: pos, yaw: wYaw, route: route, target: target),
        ),
      ),
      // логотип
      Positioned(top: pad.top + 6, left: 0, right: 0, child: const Center(child: HudLogo())),
      // поиск, настройки, корзина
      Positioned(
        top: pad.top + 98,
        right: 8 + pad.right,
        child: Row(children: [
          HudSquareBtn(
            icon: Icons.search,
            onTap: () => Navigator.of(context).push(MaterialPageRoute(
                builder: (_) => ProductListScreen(title: T.of('search_hint'), query: const ProductQuery(), searchMode: true))),
          ),
          const SizedBox(width: 8),
          HudSquareBtn(icon: Icons.tune, onTap: _settings),
          const SizedBox(width: 8),
          const HudCartPill(),
        ]),
      ),
      if (miniBig)
        Positioned(
          left: 12 + pad.left,
          right: 12 + pad.right,
          top: pad.top + 160,
          child: GestureDetector(
            onTap: () => setState(() => miniBig = false),
            child: AspectRatio(
              aspectRatio: sc.width / (sc.height + 1),
              child: Container(
                padding: const EdgeInsets.all(6),
                decoration: BoxDecoration(color: K.rail.withValues(alpha: .9), borderRadius: BorderRadius.circular(16)),
                child: CustomPaint(painter: MiniMapPainter(sc, pos, wYaw, route, target)),
              ),
            ),
          ),
        ),
      // джойстик
      Positioned(left: 16 + pad.left, bottom: pad.bottom + 18, child: _Joystick(onChanged: (v) => joy = v, big: true)),
      // поворот экрана и «взять товар»
      Positioned(right: 30 + pad.right, bottom: pad.bottom + 128, child: HudCircleBtn(size: 60, icon: Icons.screen_rotation, onTap: _toggleTilt, active: tilt)),
      Positioned(right: 12 + pad.right, bottom: pad.bottom + 22, child: HudCircleBtn(size: 96, icon: Icons.back_hand_outlined, onTap: _take)),
      if (nearby != null)
        Positioned(
          right: 12 + pad.right,
          bottom: pad.bottom + 196,
          child: HudHint(nearby!.type == 'checkout' ? T.of('pay_at_till') : nearby!.name.t),
        ),
    ];
  }

  // ------------------------------------------------------------ UI

  @override
  Widget build(BuildContext context) {
    final canPop = Navigator.of(context).canPop();
    return Scaffold(
      backgroundColor: K.night,
      body: LayoutBuilder(builder: (context, c) {
        size = c.biggest;
        if (error != null) return ErrorView(error!, _load);
        final sc = scene;
        if (sc == null) return const Loading();
        final view = Positioned.fill(
            child: GestureDetector(
              onScaleStart: _onScaleStart,
              onScaleUpdate: _onScaleUpdate,
              onTapUp: _onTap,
              child: CustomPaint(
                painter: StorePainter(
                  scene: sc,
                  camera: _camera,
                  walk: mode == ViewMode.walk,
                  route: route,
                  target: loc == null ? null : Offset(loc!.tx, loc!.ty),
                  player: mode == ViewMode.walk ? null : (routeFrom != null ? pos : null),
                  playerYaw: wYaw,
                  highlight: highlight,
                  time: time,
                  hits: hits,
                ),
              ),
            ),
          );
        if (widget.game && mode == ViewMode.walk) return Stack(children: [view, ..._gameHud(context, sc)]);
        return Stack(children: [
          view,
          // верхняя панель
          SafeArea(
            child: Padding(
              padding: const EdgeInsets.fromLTRB(12, 8, 12, 0),
              child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
                Row(children: [
                  if (canPop) _RoundBtn(icon: Icons.arrow_back, onTap: () => Navigator.of(context).pop()),
                  if (canPop) const SizedBox(width: 8),
                  Expanded(
                    child: Text(T.of(widget.findProduct != null ? 'where' : 'store_map'),
                        style: TextStyle(color: mode == ViewMode.walk ? K.ink : Colors.white, fontSize: 20, fontWeight: FontWeight.w800)),
                  ),
                  _ModeSwitch(mode, _setMode),
                  if (widget.game) ...[
                    const SizedBox(width: 8),
                    _RoundBtn(
                      icon: Icons.grid_view_rounded,
                      onTap: () {
                        Navigator.of(context).popUntil((r) => r.isFirst);
                        context.read<AppState>().setInShell(true);
                      },
                    ),
                  ],
                ]),
                if (loc != null && widget.findProduct != null) ...[const SizedBox(height: 10), _FindCard(widget.findProduct!, loc!, onWalk: () => _setMode(ViewMode.walk))],
              ]),
            ),
          ),
          if (mode == ViewMode.walk) ...[
            // мини-карта
            Positioned(
              right: 12,
              top: MediaQuery.of(context).padding.top + (loc != null ? 150 : 64),
              child: GestureDetector(
                onTap: () => setState(() => miniBig = !miniBig),
                child: AnimatedContainer(
                  duration: const Duration(milliseconds: 200),
                  width: miniBig ? 260 : 132,
                  height: miniBig ? 190 : 98,
                  padding: const EdgeInsets.all(4),
                  decoration: BoxDecoration(color: K.rail.withValues(alpha: .85), borderRadius: BorderRadius.circular(12)),
                  child: CustomPaint(painter: MiniMapPainter(sc, pos, wYaw, route, loc == null ? null : Offset(loc!.tx, loc!.ty))),
                ),
              ),
            ),
            Positioned(left: 20, bottom: 28, child: _Joystick(onChanged: (v) => joy = v)),
            if (nearby != null)
              Positioned(
                left: 170,
                right: 12,
                bottom: 96,
                child: Align(
                  alignment: Alignment.centerRight,
                  child: FilledButton.icon(
                    style: FilledButton.styleFrom(backgroundColor: nearby!.type == 'checkout' ? K.green : K.rail),
                    onPressed: () => _openSection(nearby!),
                    icon: Icon(nearby!.type == 'checkout' ? Icons.point_of_sale : (nearby!.type == 'scale' ? Icons.scale : Icons.shelves)),
                    label: Text(nearby!.type == 'checkout' ? T.of('pay_at_till') : nearby!.name.t, overflow: TextOverflow.ellipsis),
                  ),
                ),
              ),
          ] else
            Positioned(
              left: 16,
              bottom: 24,
              right: 150,
              child: Text(T.of(route.isNotEmpty ? 'route_hint' : 'tap_zone'), style: const TextStyle(color: Colors.white70, fontSize: 13)),
            ),
          Positioned(right: 12, bottom: 24, child: _CartPill(onTill: _payAtTill)),
        ]);
      }),
    );
  }
}

class _RoundBtn extends StatelessWidget {
  final IconData icon;
  final VoidCallback onTap;
  const _RoundBtn({required this.icon, required this.onTap});
  @override
  Widget build(BuildContext context) => Material(
        color: K.paper,
        shape: const CircleBorder(),
        elevation: 2,
        child: InkWell(customBorder: const CircleBorder(), onTap: onTap, child: Padding(padding: const EdgeInsets.all(10), child: Icon(icon, color: K.ink))),
      );
}

class _ModeSwitch extends StatelessWidget {
  final ViewMode mode;
  final void Function(ViewMode) onChange;
  const _ModeSwitch(this.mode, this.onChange);
  @override
  Widget build(BuildContext context) {
    Widget b(ViewMode m, String label, IconData icon) {
      final sel = mode == m;
      return GestureDetector(
        onTap: () => onChange(m),
        child: AnimatedContainer(
          duration: const Duration(milliseconds: 180),
          padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 8),
          decoration: BoxDecoration(color: sel ? K.yellow : Colors.transparent, borderRadius: BorderRadius.circular(10)),
          child: Row(mainAxisSize: MainAxisSize.min, children: [
            Icon(icon, size: 18, color: sel ? K.ink : K.onRail),
            if (sel) ...[const SizedBox(width: 4), Text(label, style: const TextStyle(fontWeight: FontWeight.w700, color: K.ink))],
          ]),
        ),
      );
    }

    return Container(
      padding: const EdgeInsets.all(3),
      decoration: BoxDecoration(color: K.rail.withValues(alpha: .9), borderRadius: BorderRadius.circular(13)),
      child: Row(mainAxisSize: MainAxisSize.min, children: [
        b(ViewMode.orbit, T.of('view_3d'), Icons.view_in_ar),
        b(ViewMode.top, T.of('view_2d'), Icons.map_outlined),
        b(ViewMode.walk, T.of('view_walk'), Icons.directions_walk),
      ]),
    );
  }
}

class _FindCard extends StatelessWidget {
  final Product p;
  final ProductLocation loc;
  final VoidCallback onWalk;
  const _FindCard(this.p, this.loc, {required this.onWalk});
  @override
  Widget build(BuildContext context) => Container(
        padding: const EdgeInsets.all(10),
        decoration: BoxDecoration(color: K.paper, borderRadius: BorderRadius.circular(14), boxShadow: const [BoxShadow(color: Colors.black26, blurRadius: 10)]),
        child: Row(children: [
          SizedBox(width: 52, height: 52, child: ProductImage(product: p, iconSize: 24, radius: 10)),
          const SizedBox(width: 10),
          Expanded(
            child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
              Text(p.name.t, maxLines: 1, overflow: TextOverflow.ellipsis, style: const TextStyle(fontWeight: FontWeight.w700)),
              const SizedBox(height: 2),
              Text(
                [if (loc.section != null) loc.section!.name.t, if ((loc.shelf ?? '').isNotEmpty) '${T.of('shelf')} ${loc.shelf}'].join(' · '),
                style: const TextStyle(color: K.dim, fontSize: 13),
              ),
            ]),
          ),
          FilledButton(
            style: FilledButton.styleFrom(minimumSize: const Size(0, 40), padding: const EdgeInsets.symmetric(horizontal: 12)),
            onPressed: onWalk,
            child: Text(T.of('show_way'), style: const TextStyle(fontSize: 13)),
          ),
        ]),
      );
}

class _CartPill extends StatelessWidget {
  final VoidCallback onTill;
  const _CartPill({required this.onTill});
  @override
  Widget build(BuildContext context) {
    final cart = context.select<AppState, Cart>((s) => s.cart);
    return Material(
      color: K.red,
      borderRadius: BorderRadius.circular(14),
      elevation: 4,
      child: InkWell(
        borderRadius: BorderRadius.circular(14),
        onTap: () => Navigator.of(context).push(MaterialPageRoute(builder: (_) => const CartScreen(standalone: true))),
        onLongPress: onTill,
        child: Padding(
          padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 10),
          child: Row(mainAxisSize: MainAxisSize.min, children: [
            Badge(
              isLabelVisible: cart.items.isNotEmpty,
              label: Text('${cart.items.length}'),
              backgroundColor: K.yellow,
              textColor: K.ink,
              child: const Icon(Icons.shopping_cart, color: Colors.white),
            ),
            const SizedBox(width: 10),
            Text(T.money(cart.summary.subtotal), style: const TextStyle(color: Colors.white, fontWeight: FontWeight.w800)),
          ]),
        ),
      ),
    );
  }
}

class _Joystick extends StatefulWidget {
  final void Function(Offset) onChanged;
  final bool big;
  const _Joystick({required this.onChanged, this.big = false});
  @override
  State<_Joystick> createState() => _JoystickState();
}

class _JoystickState extends State<_Joystick> {
  Offset knob = Offset.zero;
  double get r => widget.big ? 74 : 62;
  double get knobR => widget.big ? 30 : 22;

  void _set(Offset local) {
    final max = r - knobR + 4;
    var v = local - Offset(r, r);
    if (v.distance > max) v = v / v.distance * max;
    setState(() => knob = v);
    widget.onChanged(v / max);
  }

  @override
  Widget build(BuildContext context) => GestureDetector(
        onPanStart: (d) => _set(d.localPosition),
        onPanUpdate: (d) => _set(d.localPosition),
        onPanEnd: (_) {
          setState(() => knob = Offset.zero);
          widget.onChanged(Offset.zero);
        },
        child: Container(
          width: r * 2,
          height: r * 2,
          decoration: BoxDecoration(
            shape: BoxShape.circle,
            color: widget.big ? Colors.white.withValues(alpha: .14) : K.rail.withValues(alpha: .35),
            border: Border.all(color: Colors.white.withValues(alpha: widget.big ? .55 : .7), width: 2),
          ),
          child: Center(
            child: Transform.translate(
              offset: knob,
              child: Container(
                width: knobR * 2,
                height: knobR * 2,
                decoration: BoxDecoration(
                  shape: BoxShape.circle,
                  color: widget.big ? Colors.white : K.red,
                  boxShadow: const [BoxShadow(color: Colors.black26, blurRadius: 8, offset: Offset(0, 2))],
                ),
                child: widget.big ? null : const Icon(Icons.open_with, color: Colors.white, size: 20),
              ),
            ),
          ),
        ),
      );
}

class _SectionSheet extends StatelessWidget {
  final Section s;
  const _SectionSheet(this.s);
  @override
  Widget build(BuildContext context) {
    final api = context.read<AppState>().api;
    final isScale = s.type == 'scale';
    return SafeArea(
      child: SizedBox(
        height: 470,
        child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
          Padding(
            padding: const EdgeInsets.fromLTRB(16, 0, 8, 8),
            child: Row(children: [
              Container(width: 14, height: 14, decoration: BoxDecoration(color: K.hex(s.color, K.red), borderRadius: BorderRadius.circular(4))),
              const SizedBox(width: 8),
              Expanded(child: Text(s.name.t, style: const TextStyle(fontSize: 20, fontWeight: FontWeight.w800))),
              TextButton(
                onPressed: () {
                  Navigator.pop(context);
                  Navigator.of(context).push(MaterialPageRoute(
                      builder: (_) => ProductListScreen(title: s.name.t, query: isScale ? const ProductQuery(unit: 'kg') : ProductQuery(sectionId: s.id))));
                },
                child: Text(T.of('see_all')),
              ),
            ]),
          ),
          if (isScale)
            Padding(padding: const EdgeInsets.fromLTRB(16, 0, 16, 8), child: Text(T.of('weigh'), style: const TextStyle(color: K.dim))),
          Expanded(
            child: Async<Paged<Product>>(
              load: () => isScale ? api.products(unit: 'kg', limit: 20) : api.products(sectionId: s.id, limit: 20),
              builder: (_, page, _) => page.items.isEmpty
                  ? EmptyView(icon: Icons.inventory_2_outlined, title: T.of('empty'))
                  : Align(alignment: Alignment.topLeft, child: HProducts(page.items)),
            ),
          ),
        ]),
      ),
    );
  }
}


/// Нижняя панель как на сайте: «Идти», «Смотреть», «Взять товар».
class ActionBar extends StatelessWidget {
  final void Function(bool) onWalk;
  final VoidCallback onLook, onTake;
  const ActionBar({required this.onWalk, required this.onLook, required this.onTake});

  @override
  Widget build(BuildContext context) => Container(
        color: K.railD,
        padding: EdgeInsets.fromLTRB(8, 8, 8, 8 + MediaQuery.of(context).padding.bottom),
        child: Row(children: [
          Expanded(
            child: GestureDetector(
              onTapDown: (_) => onWalk(true),
              onTapUp: (_) => onWalk(false),
              onTapCancel: () => onWalk(false),
              child: _ActBtn(icon: Icons.adjust, label: T.of('act_walk')),
            ),
          ),
          const SizedBox(width: 8),
          Expanded(child: GestureDetector(onTap: onLook, child: _ActBtn(icon: Icons.alt_route, label: T.of('act_look')))),
          const SizedBox(width: 8),
          Expanded(child: GestureDetector(onTap: onTake, child: _ActBtn(icon: Icons.back_hand_outlined, label: T.of('act_take')))),
        ]),
      );
}

class _ActBtn extends StatelessWidget {
  final IconData icon;
  final String label;
  const _ActBtn({required this.icon, required this.label});
  @override
  Widget build(BuildContext context) => Container(
        height: 64,
        padding: const EdgeInsets.symmetric(horizontal: 8),
        decoration: const ShapeDecoration(color: K.paper, shape: TicketBorder(notch: 8)),
        child: Row(mainAxisAlignment: MainAxisAlignment.center, children: [
          Icon(icon, color: K.red, size: 24),
          const SizedBox(width: 6),
          Flexible(child: Text(label, maxLines: 2, style: const TextStyle(fontWeight: FontWeight.w700, fontSize: 15, height: 1.1, color: K.ink))),
        ]),
      );
}
