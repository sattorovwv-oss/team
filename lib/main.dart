import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:provider/provider.dart';

import 'i18n.dart';
import 'screens/cart.dart';
import 'screens/catalog.dart';
import 'screens/home.dart';
import 'screens/profile.dart';
import 'screens/store_map.dart';
import 'screens/welcome.dart';
import 'state.dart';
import 'theme.dart';

void main() {
  WidgetsFlutterBinding.ensureInitialized();
  SystemChrome.setSystemUIOverlayStyle(const SystemUiOverlayStyle(statusBarColor: Colors.transparent));
  final st = AppState()..init();
  runApp(ChangeNotifierProvider.value(value: st, child: const KorzinkaApp()));
}

class KorzinkaApp extends StatelessWidget {
  const KorzinkaApp({super.key});

  @override
  Widget build(BuildContext context) {
    final lang = context.select<AppState, String>((s) => s.lang);
    final ready = context.select<AppState, bool>((s) => s.ready);
    final inShell = context.select<AppState, bool>((s) => s.inShell);
    return MaterialApp(
      // смена языка пересобирает всё дерево
      key: ValueKey(lang),
      title: T.of('app'),
      debugShowCheckedModeBanner: false,
      theme: K.theme(),
      home: !ready ? const Splash() : (inShell ? const Shell() : const WelcomeScreen()),
    );
  }
}

class Splash extends StatelessWidget {
  const Splash({super.key});
  @override
  Widget build(BuildContext context) => const Scaffold(
        backgroundColor: K.red,
        body: Center(child: Logo(size: 84, light: true)),
      );
}

class Logo extends StatelessWidget {
  final double size;
  final bool light;
  const Logo({super.key, this.size = 40, this.light = false});
  @override
  Widget build(BuildContext context) => Row(mainAxisSize: MainAxisSize.min, children: [
        Container(
          width: size,
          height: size,
          decoration: BoxDecoration(color: light ? Colors.white : K.red, borderRadius: BorderRadius.circular(size * .22)),
          child: Icon(Icons.shopping_basket_outlined, color: light ? K.red : Colors.white, size: size * .62),
        ),
        SizedBox(width: size * .25),
        Text('korzinka', style: TextStyle(fontSize: size * .5, fontWeight: FontWeight.w800, color: light ? Colors.white : K.red, letterSpacing: -.5)),
        Text(' 3D', style: TextStyle(fontSize: size * .5, fontWeight: FontWeight.w800, color: K.yellow)),
      ]);
}

class Shell extends StatelessWidget {
  const Shell({super.key});

  @override
  Widget build(BuildContext context) {
    final st = context.read<AppState>();
    return ValueListenableBuilder<int>(
      valueListenable: st.tab,
      builder: (context, tab, _) => Scaffold(
        body: IndexedStack(index: tab, children: [
          for (final (i, w) in const <Widget>[HomeScreen(), CatalogScreen(), StoreMapScreen(), CartScreen(), ProfileScreen()].indexed)
            // анимации (3D-сцена) работают только на видимой вкладке
            TickerMode(enabled: i == tab, child: w),
        ]),
        bottomNavigationBar: NavigationBar(
          selectedIndex: tab,
          onDestinationSelected: (i) => st.tab.value = i,
          destinations: [
            NavigationDestination(icon: const Icon(Icons.home_outlined), selectedIcon: const Icon(Icons.home), label: T.of('nav_home')),
            NavigationDestination(icon: const Icon(Icons.grid_view_outlined), selectedIcon: const Icon(Icons.grid_view_rounded), label: T.of('nav_catalog')),
            NavigationDestination(icon: const Icon(Icons.view_in_ar_outlined), selectedIcon: const Icon(Icons.view_in_ar), label: T.of('nav_store')),
            NavigationDestination(icon: const _CartIcon(false), selectedIcon: const _CartIcon(true), label: T.of('nav_cart')),
            NavigationDestination(icon: const Icon(Icons.person_outline), selectedIcon: const Icon(Icons.person), label: T.of('nav_profile')),
          ],
        ),
      ),
    );
  }
}

class _CartIcon extends StatelessWidget {
  final bool selected;
  const _CartIcon(this.selected);
  @override
  Widget build(BuildContext context) {
    final n = context.select<AppState, int>((s) => s.cart.items.length);
    return Badge(
      isLabelVisible: n > 0,
      label: Text('$n'),
      backgroundColor: K.red,
      child: Icon(selected ? Icons.shopping_cart : Icons.shopping_cart_outlined),
    );
  }
}
