import 'dart:async';
import 'dart:convert';
import 'dart:io';

import 'package:http/http.dart' as http;

import 'i18n.dart';
import 'models.dart';

class ApiError implements Exception {
  final int status;
  final String message;
  ApiError(this.status, this.message);
  bool get unauthorized => status == 401;
  @override
  String toString() => message;
}

/// Клиент Korzinka Online Store API.
/// Документация: https://api-production-2161462f.up.railway.app/docs
class Api {
  static const host = 'https://api-production-2161462f.up.railway.app';
  static const base = '$host/api';

  String? token;
  void Function()? onUnauthorized;
  final _c = http.Client();

  static String? imageUrl(String? path) {
    if (path == null || path.isEmpty) return null;
    if (path.startsWith('http')) return path;
    return '$host${path.startsWith('/') ? '' : '/'}$path';
  }

  Uri _u(String path, [Map<String, dynamic>? q]) {
    final qp = <String, String>{};
    q?.forEach((k, v) {
      if (v == null) return;
      if (v is String && v.isEmpty) return;
      qp[k] = v is List ? v.join(',') : '$v';
    });
    return Uri.parse('$base$path').replace(queryParameters: qp.isEmpty ? null : qp);
  }

  Map<String, String> get _h => {
        'Accept': 'application/json',
        'Content-Type': 'application/json',
        if (token != null) 'Authorization': 'Bearer $token',
      };

  Future<dynamic> _send(String method, String path, {Map<String, dynamic>? q, Object? body}) async {
    final req = http.Request(method, _u(path, q))..headers.addAll(_h);
    if (body != null) req.body = jsonEncode(body);
    http.Response res;
    try {
      res = await http.Response.fromStream(await _c.send(req).timeout(const Duration(seconds: 30)));
    } on SocketException {
      throw ApiError(0, T.of('no_net'));
    } on TimeoutException {
      throw ApiError(0, T.of('no_net'));
    } on http.ClientException {
      throw ApiError(0, T.of('no_net'));
    }
    final text = utf8.decode(res.bodyBytes);
    dynamic data;
    try {
      data = text.isEmpty ? null : jsonDecode(text);
    } catch (_) {
      data = text;
    }
    if (res.statusCode >= 200 && res.statusCode < 300) return data;
    var msg = '${T.of('error')} ${res.statusCode}';
    if (data is Map && data['message'] != null) {
      final m = data['message'];
      msg = m is List ? m.join('\n') : '$m';
    }
    if (res.statusCode == 401 && token != null) onUnauthorized?.call();
    throw ApiError(res.statusCode, msg);
  }

  Future<dynamic> get(String p, [Map<String, dynamic>? q]) => _send('GET', p, q: q);
  Future<dynamic> post(String p, [Object? b]) => _send('POST', p, body: b ?? {});
  Future<dynamic> patch(String p, Object b) => _send('PATCH', p, body: b);
  Future<dynamic> delete(String p) => _send('DELETE', p);

  Map<String, dynamic> _m(dynamic d) => (d as Map).cast<String, dynamic>();
  List<Map<String, dynamic>> _l(dynamic d) => (d as List).map((e) => (e as Map).cast<String, dynamic>()).toList();

  // ---------- Auth / профиль ----------
  Future<(String, User)> login(String phone, String password) async {
    final d = _m(await post('/auth/login', {'phone': phone, 'password': password}));
    return (d['accessToken'] as String, User.from(_m(d['user'])));
  }

  Future<(String, User)> register({required String phone, required String fullName, required String password, String? email, String? language}) async {
    final d = _m(await post('/auth/register', {
      'phone': phone,
      'fullName': fullName,
      'password': password,
      if (email != null && email.isNotEmpty) 'email': email,
      if (language != null) 'language': language,
    }));
    return (d['accessToken'] as String, User.from(_m(d['user'])));
  }

  Future<User> me() async => User.from(_m(await get('/users/me')));
  Future<User> updateMe(Map<String, dynamic> b) async => User.from(_m(await patch('/users/me', b)));
  Future<void> changePassword(String cur, String next) => patch('/users/me/password', {'currentPassword': cur, 'newPassword': next});
  Future<UserSettings> settings() async => UserSettings.from(_m(await get('/users/me/settings')));
  Future<UserSettings> updateSettings(Map<String, dynamic> b) async => UserSettings.from(_m(await patch('/users/me/settings', b)));

  // ---------- Каталог ----------
  Future<List<Category>> categories() async => _l(await get('/categories', {'tree': true})).map(Category.from).toList();
  Future<Paged<Brand>> brands({int limit = 100}) async => Paged.from(_m(await get('/brands', {'limit': limit})), Brand.from);

  Future<Paged<Product>> products({
    int page = 1,
    int limit = 20,
    String? search,
    int? categoryId,
    List<int>? brandIds,
    int? minPrice,
    int? maxPrice,
    String? promoType,
    int? sectionId,
    bool? onSale,
    bool? isNew,
    bool? inStock,
    String? sortBy,
    String? order,
    String? unit,
  }) async {
    final d = await get('/products', {
      'page': page,
      'limit': limit,
      'search': search,
      'categoryId': categoryId,
      'brandIds': (brandIds == null || brandIds.isEmpty) ? null : brandIds,
      'minPrice': minPrice,
      'maxPrice': maxPrice,
      'promoType': promoType,
      'sectionId': sectionId,
      'onSale': onSale,
      'isNew': isNew,
      'inStock': inStock,
      'sortBy': sortBy,
      'order': order,
      'unit': unit,
    });
    return Paged.from(_m(d), Product.from);
  }

  Future<Product> product(String idOrSlug) async => Product.from(_m(await get('/products/$idOrSlug')));
  Future<List<Product>> similar(int id, {int limit = 10}) async => _l(await get('/products/$id/similar', {'limit': limit})).map(Product.from).toList();
  Future<ProductLocation> location(int id) async => ProductLocation.from(_m(await get('/products/$id/location')));

  Future<Paged<Review>> reviews(int productId, {int page = 1}) async => Paged.from(_m(await get('/products/$productId/reviews', {'page': page, 'limit': 20})), Review.from);
  Future<void> addReview(int productId, int rating, String? comment) =>
      post('/products/$productId/reviews', {'rating': rating, if (comment != null && comment.isNotEmpty) 'comment': comment});
  Future<void> deleteReview(int id) => delete('/reviews/$id');

  // ---------- Избранное ----------
  Future<List<Product>> favorites() async => _l(await get('/favorites')).map((f) => Product.from((f['product'] as Map).cast<String, dynamic>())..isFavorite = true).toList();
  Future<void> addFavorite(int id) => post('/favorites/$id');
  Future<void> removeFavorite(int id) => delete('/favorites/$id');

  // ---------- Корзина ----------
  Future<Cart> cart() async => Cart.from(_m(await get('/cart')));
  Future<Cart> clearCart() async => Cart.from(_m(await delete('/cart')));
  Future<Cart> addToCart(int productId, num qty) async => Cart.from(_m(await post('/cart/items', {'productId': productId, 'quantity': qty})));
  Future<Cart> setQty(int productId, num qty) async => Cart.from(_m(await patch('/cart/items/$productId', {'quantity': qty})));
  Future<Cart> removeFromCart(int productId) async => Cart.from(_m(await delete('/cart/items/$productId')));
  Future<(ScaleLabel, Cart?)> weigh(int productId, double kg, {bool addToCart = true}) async {
    final d = _m(await post('/cart/weigh', {'productId': productId, 'weightKg': kg, 'addToCart': addToCart}));
    return (ScaleLabel.from(_m(d['label'])), d['cart'] == null ? null : Cart.from(_m(d['cart'])));
  }

  // ---------- Заказы ----------
  Future<Order> createOrder(Map<String, dynamic> b) async => Order.from(_m(await post('/orders', b)));
  Future<Paged<Order>> myOrders({int page = 1, String? status}) async => Paged.from(_m(await get('/orders/my', {'page': page, 'limit': 20, 'status': status})), Order.from);
  Future<Order> order(int id) async => Order.from(_m(await get('/orders/$id')));
  Future<Order> cancelOrder(int id, String? reason) async => Order.from(_m(await post('/orders/$id/cancel', {if (reason != null && reason.isNotEmpty) 'reason': reason})));

  // ---------- Адреса ----------
  Future<List<Address>> addresses() async => _l(await get('/addresses')).map(Address.from).toList();
  Future<Address> addAddress(Map<String, dynamic> b) async => Address.from(_m(await post('/addresses', b)));
  Future<Address> updateAddress(int id, Map<String, dynamic> b) async => Address.from(_m(await patch('/addresses/$id', b)));
  Future<void> deleteAddress(int id) => delete('/addresses/$id');

  // ---------- Филиалы, баннеры, бонусы, карта ----------
  Future<List<Store>> stores({String? city}) async => _l(await get('/stores', {'city': city})).map(Store.from).toList();
  Future<List<Store>> nearestStores(double lat, double lng) async => _l(await get('/stores/nearest', {'lat': lat, 'lng': lng, 'limit': 5})).map(Store.from).toList();
  Future<List<PromoBanner>> banners({String? placement}) async => _l(await get('/banners', {'placement': placement})).map(PromoBanner.from).toList();
  Future<MyBonus> bonus({int page = 1}) async => MyBonus.from(_m(await get('/bonus/me', {'page': page, 'limit': 30})));
  Future<StoreMap> storeMap() async => StoreMap.from(_m(await get('/sections')));

  // ---------- Касса (3D-магазин) ----------
  Future<CheckoutSession> startCheckout({int? storeId}) async => CheckoutSession.from(_m(await post('/checkout', {if (storeId != null) 'storeId': storeId})));
  Future<CheckoutSession> checkoutState(int id) async => CheckoutSession.from(_m(await get('/checkout/$id')));
  Future<(CheckoutLine, CheckoutSession, bool)> scan(int id, {int? productId}) async {
    final d = _m(await post('/checkout/$id/scan', {if (productId != null) 'productId': productId}));
    return (CheckoutLine.from(_m(d['scanned'])), CheckoutSession.from(_m(d['session'])), d['readyToPay'] == true);
  }

  Future<CheckoutSession> scanAll(int id) async => CheckoutSession.from(_m(await post('/checkout/$id/scan-all')));
  Future<Receipt> pay(int id, String method, {int? useBonus}) async =>
      Receipt.from(_m(await post('/checkout/$id/pay', {'paymentMethod': method, if (useBonus != null && useBonus > 0) 'useBonus': useBonus})));
  Future<void> cancelCheckout(int id) => post('/checkout/$id/cancel');
}
