import 'package:flutter/foundation.dart' hide Category;
import 'package:shared_preferences/shared_preferences.dart';

import 'api.dart';
import 'i18n.dart';
import 'models.dart';

class AppState extends ChangeNotifier {
  final api = Api();
  late SharedPreferences _p;

  String lang = 'uz';
  User? user;
  Cart cart = Cart.empty;
  final Set<int> favIds = {};
  List<Category>? categories;
  StoreMap? storeMap;
  bool ready = false;

  /// false — стартовый экран 3D-магазина, true — онлайн-каталог с вкладками.
  bool inShell = false;
  void setInShell(bool v) {
    inShell = v;
    tab.value = 0;
    notifyListeners();
  }

  /// Номер вкладки нижней навигации (чтобы переключать из любого экрана).
  final tab = ValueNotifier<int>(0);

  bool get loggedIn => api.token != null;

  Future<void> init() async {
    _p = await SharedPreferences.getInstance();
    lang = _p.getString('lang') ?? 'uz';
    T.lang = lang;
    api.token = _p.getString('token');
    api.onUnauthorized = () => logout();
    ready = true;
    notifyListeners();
    if (loggedIn) {
      try {
        user = await api.me();
        notifyListeners();
        await Future.wait([refreshCart(), refreshFavorites()]);
      } catch (_) {}
    }
  }

  Future<void> setLang(String l) async {
    lang = l;
    T.lang = l;
    await _p.setString('lang', l);
    notifyListeners();
    if (loggedIn) {
      try {
        user = await api.updateMe({'language': l});
      } catch (_) {}
    }
  }

  Future<void> _signedIn(String token, User u) async {
    api.token = token;
    user = u;
    await _p.setString('token', token);
    if (u.language != lang && ['uz', 'ru', 'en'].contains(u.language)) {
      // берём язык из профиля только если пользователь не менял его в приложении
      if (_p.getString('lang') == null) {
        lang = u.language;
        T.lang = lang;
      }
    }
    notifyListeners();
    await Future.wait([refreshCart(), refreshFavorites()]);
  }

  Future<void> login(String phone, String password) async {
    final (t, u) = await api.login(phone, password);
    await _signedIn(t, u);
  }

  Future<void> register({required String phone, required String fullName, required String password, String? email}) async {
    final (t, u) = await api.register(phone: phone, fullName: fullName, password: password, email: email, language: lang);
    await _signedIn(t, u);
  }

  Future<void> logout() async {
    api.token = null;
    user = null;
    cart = Cart.empty;
    favIds.clear();
    await _p.remove('token');
    notifyListeners();
  }

  Future<void> refreshUser() async {
    if (!loggedIn) return;
    user = await api.me();
    notifyListeners();
  }

  // ---------- корзина ----------
  void _setCart(Cart c) {
    cart = c;
    notifyListeners();
  }

  Future<void> refreshCart() async {
    if (!loggedIn) return;
    _setCart(await api.cart());
  }

  Future<void> addToCart(Product p, [num? qty]) async => _setCart(await api.addToCart(p.id, qty ?? p.step));

  Future<void> setQty(Product p, double q) async {
    if (q <= 0) {
      _setCart(await api.removeFromCart(p.id));
    } else {
      _setCart(await api.setQty(p.id, q));
    }
  }

  Future<void> removeFromCart(int productId) async => _setCart(await api.removeFromCart(productId));
  Future<void> clearCart() async => _setCart(await api.clearCart());
  void cartFromServer(Cart c) => _setCart(c);

  // ---------- избранное ----------
  Future<void> refreshFavorites() async {
    if (!loggedIn) return;
    final f = await api.favorites();
    favIds
      ..clear()
      ..addAll(f.map((e) => e.id));
    notifyListeners();
  }

  bool isFav(Product p) => favIds.contains(p.id);

  Future<void> toggleFav(Product p) async {
    final was = favIds.contains(p.id);
    if (was) {
      favIds.remove(p.id);
    } else {
      favIds.add(p.id);
    }
    p.isFavorite = !was;
    notifyListeners();
    try {
      if (was) {
        await api.removeFavorite(p.id);
      } else {
        await api.addFavorite(p.id);
      }
    } catch (e) {
      if (was) {
        favIds.add(p.id);
      } else {
        favIds.remove(p.id);
      }
      p.isFavorite = was;
      notifyListeners();
      rethrow;
    }
  }

  // ---------- кэш ----------
  Future<List<Category>> loadCategories({bool force = false}) async {
    if (categories != null && !force) return categories!;
    categories = await api.categories();
    return categories!;
  }

  Future<StoreMap> loadMap({bool force = false}) async {
    if (storeMap != null && !force) return storeMap!;
    storeMap = await api.storeMap();
    return storeMap!;
  }
}
