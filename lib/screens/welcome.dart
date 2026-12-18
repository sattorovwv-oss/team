import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import 'package:url_launcher/url_launcher.dart';

import '../i18n.dart';
import '../state.dart';
import '../store3d/engine.dart';
import '../store3d/painter.dart';
import '../theme.dart';
import 'store_map.dart';

const instagramUrl = 'https://www.instagram.com/ansor_ai.uz/';
const founders = ['Abduhamid_Mannonov', 'AbduhakimovAbdulhay', 'KomiljonovRaximjon'];

Future<void> openUrl(String url) => launchUrl(Uri.parse(url), mode: LaunchMode.externalApplication);

String _ruItems(int n) {
  final a = n % 10, b = n % 100;
  final w = (a == 1 && b != 11) ? 'товар' : ((a >= 2 && a <= 4 && (b < 12 || b > 14)) ? 'товара' : 'товаров');
  return '$n $w';
}

/// Стартовый экран как на korzinka.visage.my: язык, «Войти в магазин», разработчики.
class WelcomeScreen extends StatelessWidget {
  const WelcomeScreen({super.key});

  void _enter(BuildContext context) => Navigator.of(context).push(
    PageRouteBuilder(
      transitionDuration: const Duration(milliseconds: 450),
      pageBuilder: (_, _, _) => const StoreMapScreen(game: true),
      transitionsBuilder: (_, a, _, child) => FadeTransition(opacity: a, child: child),
    ),
  );

  @override
  Widget build(BuildContext context) {
    final st = context.watch<AppState>();
    final units = st.cart.summary.units.round();
    final count = units > 0 ? units : st.cart.items.length;
    return Scaffold(
      backgroundColor: K.night,
      body: Stack(
        children: [
          const Positioned.fill(child: _StoreBackdrop()),
          Positioned.fill(child: ColoredBox(color: Colors.black.withValues(alpha: .35))),
          SafeArea(
            bottom: false,
            child: Center(
              child: ConstrainedBox(
                constraints: const BoxConstraints(maxWidth: 440),
                child: ListView(
                  padding: const EdgeInsets.only(top: 10),
                  children: [
                    Padding(
                      padding: const EdgeInsets.symmetric(horizontal: 14),
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.stretch,
                        children: [
                          _LangSwitch(st.lang, st.setLang),
                          const SizedBox(height: 14),
                          _HeroCard(
                            onEnter: () => _enter(context),
                            cartNote: count > 0 ? T.fmt('cart_saved', {'n': T.lang == 'ru' ? _ruItems(count) : '$count'}) : null,
                            onCatalog: () => st.setInShell(true),
                          ),
                          const SizedBox(height: 16),
                          const _DevCard(),
                        ],
                      ),
                    ),
                    const SizedBox(height: 16),
                    // панель в самом конце страницы — видна, только когда долистаешь вниз
                    ActionBar(onWalk: (v) => v ? _enter(context) : null, onLook: () => _enter(context), onTake: () => _enter(context)),
                  ],
                ),
              ),
            ),
          ),
        ],
      ),
    );
  }
}

class _LangSwitch extends StatelessWidget {
  final String lang;
  final void Function(String) onChange;
  const _LangSwitch(this.lang, this.onChange);
  @override
  Widget build(BuildContext context) => Container(
    padding: const EdgeInsets.all(4),
    decoration: BoxDecoration(color: K.railD.withValues(alpha: .92), borderRadius: BorderRadius.circular(12)),
    child: Row(
      children: [
        for (final (code, name) in const [('uz', 'O‘zbekcha'), ('ru', 'Русский'), ('en', 'English')])
          Expanded(
            child: GestureDetector(
              onTap: () => onChange(code),
              child: AnimatedContainer(
                duration: const Duration(milliseconds: 180),
                padding: const EdgeInsets.symmetric(vertical: 10),
                decoration: BoxDecoration(color: lang == code ? K.paper : Colors.transparent, borderRadius: BorderRadius.circular(9)),
                child: Text(
                  name,
                  textAlign: TextAlign.center,
                  style: TextStyle(fontWeight: FontWeight.w700, fontSize: 15, color: lang == code ? K.ink : K.onRail),
                ),
              ),
            ),
          ),
      ],
    ),
  );
}

class _HeroCard extends StatelessWidget {
  final VoidCallback onEnter, onCatalog;
  final String? cartNote;
  const _HeroCard({required this.onEnter, required this.onCatalog, this.cartNote});

  @override
  Widget build(BuildContext context) => Column(
    crossAxisAlignment: CrossAxisAlignment.stretch,
    children: [
      // красная обложка
      Container(
        decoration: BoxDecoration(
          color: K.red,
          borderRadius: const BorderRadius.vertical(top: Radius.circular(6)),
          boxShadow: const [BoxShadow(color: Colors.black38, blurRadius: 16, offset: Offset(0, 6))],
        ),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            Padding(
              padding: const EdgeInsets.fromLTRB(18, 14, 18, 0),
              child: Row(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  const Expanded(
                    child: FittedBox(
                      alignment: Alignment.centerLeft,
                      fit: BoxFit.scaleDown,
                      child: Text(
                        'Korzinka',
                        style: TextStyle(color: Colors.white, fontSize: 46, fontWeight: FontWeight.w900, fontStyle: FontStyle.italic, letterSpacing: -1),
                      ),
                    ),
                  ),
                  Text(
                    '3D',
                    style: TextStyle(
                      color: K.yellow,
                      fontSize: 24,
                      fontWeight: FontWeight.w900,
                      fontStyle: FontStyle.italic,
                      shadows: [Shadow(color: Colors.black.withValues(alpha: .3), offset: const Offset(1, 1))],
                    ),
                  ),
                ],
              ),
            ),
            Padding(
              padding: const EdgeInsets.only(top: 4),
              child: Image.asset('assets/images/hero_goods.png', height: 190, fit: BoxFit.contain, filterQuality: FilterQuality.high),
            ),
            Container(
              color: K.band,
              padding: const EdgeInsets.symmetric(vertical: 10, horizontal: 12),
              child: FittedBox(
                fit: BoxFit.scaleDown,
                child: Text(
                  T.of('hero_band'),
                  style: const TextStyle(color: K.redD, fontSize: 22, fontWeight: FontWeight.w900, fontStyle: FontStyle.italic),
                ),
              ),
            ),
          ],
        ),
      ),
      // «чек» на колечках
      Stack(
        clipBehavior: Clip.none,
        children: [
          Container(
            margin: const EdgeInsets.only(top: 8),
            padding: const EdgeInsets.fromLTRB(18, 16, 18, 14),
            decoration: BoxDecoration(
              color: K.paper,
              border: Border.all(color: K.red, width: 3),
            ),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                Text(T.of('hero_desc'), style: const TextStyle(fontSize: 17, height: 1.3, color: K.ink)),
                const SizedBox(height: 14),
                SizedBox(
                  height: 66,
                  child: FilledButton(
                    onPressed: onEnter,
                    style: FilledButton.styleFrom(
                      elevation: 0,
                      padding: const EdgeInsets.symmetric(horizontal: 20),
                      shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(24)),
                    ),
                    child: Row(
                      mainAxisAlignment: MainAxisAlignment.center,
                      children: [
                        Flexible(
                          child: FittedBox(
                            child: Text(
                              T.of('enter_store'),
                              style: const TextStyle(
                                fontSize: 24,
                                fontWeight: FontWeight.w900,
                                fontStyle: FontStyle.italic,
                                shadows: [Shadow(color: Color(0x66000000), offset: Offset(1, 2), blurRadius: 2)],
                              ),
                            ),
                          ),
                        ),
                        const SizedBox(width: 16),
                        const Icon(Icons.arrow_forward, size: 24, weight: 300),
                      ],
                    ),
                  ),
                ),
                if (cartNote != null) ...[const SizedBox(height: 12), Text(cartNote!, style: const TextStyle(color: K.dim, fontSize: 15))],
              ],
            ),
          ),
          // два колечка, на которых «висит» карточка
          for (final a in const [Alignment.topLeft, Alignment.topRight])
            Positioned.fill(
              top: -12,
              child: Align(
                alignment: a,
                child: Padding(
                  padding: const EdgeInsets.symmetric(horizontal: 36),
                  child: Container(
                    width: 9,
                    height: 26,
                    decoration: BoxDecoration(
                      borderRadius: BorderRadius.circular(5),
                      border: Border.all(color: const Color(0xFFB9B3AA), width: 2.2),
                      color: Colors.white.withValues(alpha: .25),
                    ),
                  ),
                ),
              ),
            ),
        ],
      ),
    ],
  );
}

class _DevCard extends StatelessWidget {
  const _DevCard();

  @override
  Widget build(BuildContext context) => Container(
    padding: const EdgeInsets.fromLTRB(16, 14, 16, 12),
    decoration: BoxDecoration(
      color: const Color(0xF21B1C2A),
      borderRadius: BorderRadius.circular(16),
      border: Border.all(color: Colors.white12),
    ),
    child: Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        Text(
          T.of('dev'),
          style: const TextStyle(color: Color(0xFF9AA0B8), fontWeight: FontWeight.w800, letterSpacing: 1.2, fontSize: 13),
        ),
        const SizedBox(height: 10),
        Row(
          children: [
            const AnsorLogo(),
            const SizedBox(width: 14),
            Expanded(
              child: DecoratedBox(
                decoration: BoxDecoration(
                  borderRadius: BorderRadius.circular(30),
                  gradient: const LinearGradient(colors: [Color(0xFFF58529), Color(0xFFDD2A7B), Color(0xFF8134AF), Color(0xFF515BD4)]),
                ),
                child: Material(
                  type: MaterialType.transparency,
                  child: InkWell(
                    borderRadius: BorderRadius.circular(30),
                    onTap: () => openUrl(instagramUrl),
                    child: Padding(
                      padding: const EdgeInsets.symmetric(vertical: 13, horizontal: 10),
                      child: Row(
                        mainAxisAlignment: MainAxisAlignment.center,
                        children: [
                          Container(
                            padding: const EdgeInsets.all(3),
                            decoration: BoxDecoration(color: Colors.white, borderRadius: BorderRadius.circular(7)),
                            child: const Icon(Icons.camera_alt_outlined, size: 16, color: Color(0xFFDD2A7B)),
                          ),
                          const SizedBox(width: 8),
                          Flexible(
                            child: FittedBox(
                              child: Text(
                                T.of('subscribe'),
                                style: const TextStyle(color: Colors.white, fontWeight: FontWeight.w800, fontSize: 16),
                              ),
                            ),
                          ),
                        ],
                      ),
                    ),
                  ),
                ),
              ),
            ),
          ],
        ),
        const SizedBox(height: 12),
        Text(
          T.of('founders'),
          style: const TextStyle(color: Color(0xFF9AA0B8), fontWeight: FontWeight.w800, letterSpacing: 1.2, fontSize: 13),
        ),
        const SizedBox(height: 4),
        for (final f in founders)
          InkWell(
            borderRadius: BorderRadius.circular(8),
            onTap: () => openUrl('https://t.me/$f'),
            child: Padding(
              padding: const EdgeInsets.symmetric(vertical: 8, horizontal: 6),
              child: Row(
                children: [
                  const Icon(Icons.telegram, color: Color(0xFF29A9EB), size: 20),
                  const SizedBox(width: 10),
                  Expanded(
                    child: Text(
                      f,
                      style: const TextStyle(color: Colors.white, fontWeight: FontWeight.w700, fontSize: 15),
                    ),
                  ),
                ],
              ),
            ),
          ),
      ],
    ),
  );
}

class AnsorLogo extends StatelessWidget {
  const AnsorLogo({super.key});
  @override
  Widget build(BuildContext context) => Column(
    mainAxisSize: MainAxisSize.min,
    children: [
      // оригинальный логотип с сайта; тёмную подпись обрезаем и пишем белым
      ClipRect(
        child: Align(
          alignment: Alignment.topCenter,
          heightFactor: 0.76,
          child: Image.asset('assets/images/ansor_ai.webp', width: 92, filterQuality: FilterQuality.high),
        ),
      ),
      const SizedBox(height: 4),
      ShaderMask(
        shaderCallback: (r) => const LinearGradient(colors: [Colors.white, Color(0xFFCFD8FF)]).createShader(r),
        child: const Text(
          'ANSOR AI',
          style: TextStyle(color: Colors.white, fontWeight: FontWeight.w800, fontSize: 15, letterSpacing: .5),
        ),
      ),
    ],
  );
}

/// Фон — вид из входа магазина (тот же 3D-рендер).
class _StoreBackdrop extends StatefulWidget {
  const _StoreBackdrop();
  @override
  State<_StoreBackdrop> createState() => _StoreBackdropState();
}

class _StoreBackdropState extends State<_StoreBackdrop> {
  Scene? scene;
  @override
  void initState() {
    super.initState();
    context
        .read<AppState>()
        .loadMap()
        .then((m) {
          if (mounted) setState(() => scene = Scene.build(m));
        })
        .catchError((_) {});
  }

  @override
  Widget build(BuildContext context) {
    final sc = scene;
    if (sc == null)
      return const DecoratedBox(
        decoration: BoxDecoration(
          gradient: LinearGradient(begin: Alignment.topCenter, end: Alignment.bottomCenter, colors: [K.night, K.rail]),
        ),
      );
    final pos = Offset(sc.entrance.dx + 1.5, sc.height - 1.2);
    return CustomPaint(
      painter: StorePainter(
        scene: sc,
        camera: (s) => Cam(V3(pos.dx, pos.dy, 1.6), 0.35, -0.05, s, fov: 1.15),
        walk: true,
        route: const [],
        target: null,
        player: null,
        playerYaw: 0,
        highlight: null,
        time: 0,
        hits: [],
      ),
    );
  }
}
