import 'package:flutter/material.dart';

/// Палитра взята с korzinka.visage.my (CSS-переменные .ui).
class K {
  static const red = Color(0xFFD8232A);
  static const redD = Color(0xFFB5161D);
  static const redL = Color(0xFFFBE3DC);
  static const yellow = Color(0xFFFFDF3A);
  static const band = Color(0xFFFFE36B);
  static const paper = Color(0xFFFFFDF8);
  static const cream = Color(0xFFF6EFE2);
  static const line = Color(0xFFDDD0BC);
  static const ink = Color(0xFF2B2829);
  static const dim = Color(0xFF655B58);
  static const green = Color(0xFF25702C);
  static const rail = Color(0xFF3B3B42);
  static const railD = Color(0xFF2A2A30);
  static const railL = Color(0xFF56565F);
  static const onRail = Color(0xFFF4EFE6);
  static const night = Color(0xFF171413);

  static const till = 'monospace';

  static ThemeData theme() {
    final base = ThemeData(
      useMaterial3: true,
      fontFamily: 'Rubik', // как на сайте
      colorScheme: ColorScheme.fromSeed(
        seedColor: red,
        primary: red,
        secondary: yellow,
        surface: paper,
        onSurface: ink,
      ),
      scaffoldBackgroundColor: cream,
    );
    return base.copyWith(
      appBarTheme: const AppBarTheme(
        backgroundColor: red,
        foregroundColor: Colors.white,
        elevation: 0,
        centerTitle: false,
        titleTextStyle: TextStyle(fontFamily: 'Rubik', fontSize: 20, fontWeight: FontWeight.w700, color: Colors.white),
      ),
      cardTheme: CardThemeData(
        color: paper,
        elevation: 0,
        margin: EdgeInsets.zero,
        shape: RoundedRectangleBorder(
          borderRadius: BorderRadius.circular(14),
          side: const BorderSide(color: line),
        ),
      ),
      filledButtonTheme: FilledButtonThemeData(
        style: FilledButton.styleFrom(
          backgroundColor: red,
          foregroundColor: Colors.white,
          minimumSize: const Size(48, 50),
          textStyle: const TextStyle(fontFamily: 'Rubik', fontSize: 16, fontWeight: FontWeight.w700),
          shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
        ),
      ),
      outlinedButtonTheme: OutlinedButtonThemeData(
        style: OutlinedButton.styleFrom(
          foregroundColor: ink,
          minimumSize: const Size(48, 50),
          side: const BorderSide(color: line, width: 1.5),
          textStyle: const TextStyle(fontFamily: 'Rubik', fontSize: 16, fontWeight: FontWeight.w600),
          shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
        ),
      ),
      inputDecorationTheme: InputDecorationTheme(
        filled: true,
        fillColor: Colors.white,
        border: OutlineInputBorder(borderRadius: BorderRadius.circular(12), borderSide: const BorderSide(color: line)),
        enabledBorder: OutlineInputBorder(borderRadius: BorderRadius.circular(12), borderSide: const BorderSide(color: line)),
        focusedBorder: OutlineInputBorder(borderRadius: BorderRadius.circular(12), borderSide: const BorderSide(color: red, width: 2)),
        contentPadding: const EdgeInsets.symmetric(horizontal: 14, vertical: 14),
      ),
      chipTheme: base.chipTheme.copyWith(
        backgroundColor: paper,
        selectedColor: yellow,
        side: const BorderSide(color: line),
        labelStyle: const TextStyle(fontFamily: 'Rubik', color: ink, fontWeight: FontWeight.w600),
      ),
      navigationBarTheme: NavigationBarThemeData(
        backgroundColor: paper,
        indicatorColor: yellow,
        labelTextStyle: WidgetStateProperty.all(const TextStyle(fontFamily: 'Rubik', fontSize: 12, fontWeight: FontWeight.w600, color: ink)),
      ),
      snackBarTheme: const SnackBarThemeData(behavior: SnackBarBehavior.floating, backgroundColor: rail),
    );
  }

  static Color hex(String? h, [Color fallback = dim]) {
    if (h == null || h.isEmpty) return fallback;
    var s = h.replaceFirst('#', '');
    if (s.length == 3) s = s.split('').map((c) => '$c$c').join();
    if (s.length == 6) s = 'FF$s';
    final v = int.tryParse(s, radix: 16);
    return v == null ? fallback : Color(v);
  }

  static IconData icon(String? name) {
    switch (name) {
      case 'apple':
        return Icons.eco;
      case 'baby':
        return Icons.child_friendly;
      case 'bottle':
        return Icons.local_drink;
      case 'bread':
        return Icons.bakery_dining;
      case 'candy':
        return Icons.cake;
      case 'chips':
        return Icons.fastfood;
      case 'cup':
        return Icons.coffee;
      case 'grain':
        return Icons.grass;
      case 'meat':
        return Icons.kebab_dining;
      case 'milk':
        return Icons.water_drop;
      case 'paw':
        return Icons.pets;
      case 'pen':
        return Icons.edit;
      case 'snow':
        return Icons.ac_unit;
      case 'soap':
        return Icons.soap;
      case 'spray':
        return Icons.cleaning_services;
      default:
        return Icons.shopping_basket;
    }
  }
}
