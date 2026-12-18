import 'i18n.dart';

double _d(dynamic v, [double f = 0]) => v is num ? v.toDouble() : (v is String ? double.tryParse(v) ?? f : f);
int _i(dynamic v, [int f = 0]) => v is num ? v.toInt() : (v is String ? int.tryParse(v) ?? f : f);
String? _s(dynamic v) => v?.toString();
List<Map<String, dynamic>> _list(dynamic v) => v is List ? v.whereType<Map>().map((e) => e.cast<String, dynamic>()).toList() : const [];
Map<String, dynamic>? _map(dynamic v) => v is Map ? v.cast<String, dynamic>() : null;

/// { uz, ru, en } — фронтенд выбирает язык.
class LText {
  final Map<String, String> v;
  const LText(this.v);
  factory LText.from(dynamic j) {
    if (j is Map) return LText(j.map((k, v) => MapEntry('$k', '${v ?? ''}')));
    if (j is String) return LText({'uz': j});
    return const LText({});
  }
  String get t {
    final s = v[T.lang];
    if (s != null && s.isNotEmpty) return T.uz(s);
    return T.uz(v['uz'] ?? v['ru'] ?? v['en'] ?? '');
  }

  bool get isEmpty => t.isEmpty;
  @override
  String toString() => t;
}

class Paged<E> {
  final List<E> items;
  final int page, limit, total, totalPages;
  Paged(this.items, this.page, this.limit, this.total, this.totalPages);
  factory Paged.from(Map<String, dynamic> j, E Function(Map<String, dynamic>) f) {
    final m = _map(j['meta']) ?? {};
    return Paged(_list(j['items']).map(f).toList(), _i(m['page'], 1), _i(m['limit'], 20), _i(m['total']), _i(m['totalPages'], 1));
  }
  bool get hasMore => page < totalPages;
}

class User {
  final int id;
  final String phone, fullName, role, language;
  final String? email;
  final int bonusBalance;
  User({required this.id, required this.phone, required this.fullName, required this.role, required this.language, this.email, required this.bonusBalance});
  factory User.from(Map<String, dynamic> j) => User(
        id: _i(j['id']),
        phone: _s(j['phone']) ?? '',
        fullName: _s(j['fullName']) ?? '',
        role: _s(j['role']) ?? 'customer',
        language: _s(j['language']) ?? 'uz',
        email: _s(j['email']),
        bonusBalance: _i(j['bonusBalance']),
      );
  bool get isAdmin => role == 'admin';
}

class UserSettings {
  String language, graphicsQuality;
  double volume, mouseSensitivity;
  bool music, invertY, cameraShake;
  UserSettings(this.language, this.volume, this.music, this.mouseSensitivity, this.invertY, this.cameraShake, this.graphicsQuality);
  factory UserSettings.from(Map<String, dynamic> j) => UserSettings(
        _s(j['language']) ?? 'uz',
        _d(j['volume'], 0.8),
        j['music'] == true,
        _d(j['mouseSensitivity'], 1),
        j['invertY'] == true,
        j['cameraShake'] != false,
        _s(j['graphicsQuality']) ?? 'medium',
      );
  Map<String, dynamic> toJson() => {
        'language': language,
        'volume': volume,
        'music': music,
        'mouseSensitivity': mouseSensitivity,
        'invertY': invertY,
        'cameraShake': cameraShake,
        'graphicsQuality': graphicsQuality,
      };
}

class Category {
  final int id;
  final String slug;
  final LText name;
  final String? color, icon, image;
  final int? parentId;
  final List<Category> children;
  final int productCount;
  Category({required this.id, required this.slug, required this.name, this.color, this.icon, this.image, this.parentId, this.children = const [], this.productCount = 0});
  factory Category.from(Map<String, dynamic> j) => Category(
        id: _i(j['id']),
        slug: _s(j['slug']) ?? '',
        name: LText.from(j['name']),
        color: _s(j['color']),
        icon: _s(j['icon']),
        image: _s(j['image']),
        parentId: j['parentId'] == null ? null : _i(j['parentId']),
        children: _list(j['children']).map(Category.from).toList(),
        productCount: _i(j['productCount']),
      );
  int get totalCount => productCount + children.fold(0, (a, c) => a + c.totalCount);
}

class Brand {
  final int id;
  final String name, slug;
  final String? logo;
  Brand(this.id, this.name, this.slug, this.logo);
  factory Brand.from(Map<String, dynamic> j) => Brand(_i(j['id']), _s(j['name']) ?? '', _s(j['slug']) ?? '', _s(j['logo']));
}

class Section {
  final int id;
  final String slug, type;
  final LText name;
  final String? color;
  final double x, y, w, h;
  final int productCount;
  Section({required this.id, required this.slug, required this.type, required this.name, this.color, required this.x, required this.y, required this.w, required this.h, this.productCount = 0});
  factory Section.from(Map<String, dynamic> j) => Section(
        id: _i(j['id']),
        slug: _s(j['slug']) ?? '',
        type: _s(j['type']) ?? 'zone',
        name: LText.from(j['name']),
        color: _s(j['color']),
        x: _d(j['x']),
        y: _d(j['y']),
        w: _d(j['width'], 1),
        h: _d(j['height'], 1),
        productCount: _i(j['productCount']),
      );
  bool contains(double px, double py) => px >= x && px <= x + w && py >= y && py <= y + h;
}

class StoreMap {
  final double width, height;
  final List<Section> sections;
  StoreMap(this.width, this.height, this.sections);
  factory StoreMap.from(Map<String, dynamic> j) => StoreMap(_d(j['width'], 40), _d(j['height'], 28), _list(j['sections']).map(Section.from).toList());
  Section? byType(String t) {
    for (final s in sections) {
      if (s.type == t) return s;
    }
    return null;
  }
}

class Product {
  final int id;
  final String slug;
  final LText name;
  final LText? description, promoLabel;
  final int price;
  final int? oldPrice;
  final int discountPercent;
  final String unit, promoType;
  final double weightStep;
  final int? sectionId, categoryId, brandId;
  final Section? section;
  final Category? category;
  final Brand? brand;
  final String? shelf, size, barcode;
  final List<String> images;
  final double stock;
  final double rating;
  final int reviewCount;
  final bool isNew;
  bool isFavorite;

  Product({
    required this.id,
    required this.slug,
    required this.name,
    this.description,
    this.promoLabel,
    required this.price,
    this.oldPrice,
    this.discountPercent = 0,
    this.unit = 'piece',
    this.promoType = 'none',
    this.weightStep = 1,
    this.sectionId,
    this.categoryId,
    this.brandId,
    this.section,
    this.category,
    this.brand,
    this.shelf,
    this.size,
    this.barcode,
    this.images = const [],
    this.stock = 0,
    this.rating = 0,
    this.reviewCount = 0,
    this.isNew = false,
    this.isFavorite = false,
  });

  factory Product.from(Map<String, dynamic> j) {
    final sec = _map(j['section']);
    final cat = _map(j['category']);
    final br = _map(j['brand']);
    return Product(
      id: _i(j['id']),
      slug: _s(j['slug']) ?? '',
      name: LText.from(j['name']),
      description: j['description'] == null ? null : LText.from(j['description']),
      promoLabel: j['promoLabel'] == null ? null : LText.from(j['promoLabel']),
      price: _i(j['price']),
      oldPrice: j['oldPrice'] == null ? null : _i(j['oldPrice']),
      discountPercent: _i(j['discountPercent']),
      unit: _s(j['unit']) ?? 'piece',
      promoType: _s(j['promoType']) ?? 'none',
      weightStep: _d(j['weightStep'], 1),
      sectionId: j['sectionId'] == null ? null : _i(j['sectionId']),
      categoryId: j['categoryId'] == null ? null : _i(j['categoryId']),
      brandId: j['brandId'] == null ? null : _i(j['brandId']),
      section: sec == null ? null : Section.from(sec),
      category: cat == null ? null : Category.from(cat),
      brand: br == null ? null : Brand.from(br),
      shelf: _s(j['shelf']),
      size: _s(j['size']),
      barcode: _s(j['barcode']),
      images: (j['images'] is List) ? (j['images'] as List).map((e) => '$e').where((e) => e.isNotEmpty).toList() : const [],
      stock: _d(j['stock']),
      rating: _d(j['rating']),
      reviewCount: _i(j['reviewCount']),
      isNew: j['isNew'] == true,
      isFavorite: j['isFavorite'] == true,
    );
  }

  bool get isWeighed => unit == 'kg';
  bool get inStock => stock > 0;
  bool get hasPromo => promoType != 'none';
  double get step => weightStep > 0 ? weightStep : 1;
  String get promoText => (promoLabel != null && !promoLabel!.isEmpty) ? promoLabel!.t : T.of('promo_$promoType');
  String? get colorHex => category?.color ?? section?.color;
  String? get iconName => category?.icon;
}

class Review {
  final int id, userId, rating;
  final String? comment, userName;
  final DateTime createdAt;
  Review(this.id, this.userId, this.rating, this.comment, this.userName, this.createdAt);
  factory Review.from(Map<String, dynamic> j) => Review(
        _i(j['id']),
        _i(j['userId']),
        _i(j['rating']),
        _s(j['comment']),
        _s(_map(j['user'])?['fullName']),
        DateTime.tryParse(_s(j['createdAt']) ?? '') ?? DateTime.now(),
      );
}

class CartLine {
  final int productId;
  final Product product;
  final double quantity;
  final int lineTotal, savings;
  final double freeUnits;
  final bool available;
  CartLine(this.productId, this.product, this.quantity, this.lineTotal, this.savings, this.freeUnits, this.available);
  factory CartLine.from(Map<String, dynamic> j) => CartLine(
        _i(j['productId']),
        Product.from(_map(j['product']) ?? {'id': j['productId']}),
        _d(j['quantity']),
        _i(j['lineTotal']),
        _i(j['savings']),
        _d(j['freeUnits']),
        j['available'] != false,
      );
}

class CartSummary {
  final int positions, subtotal, savings, deliveryFee, freeDeliveryFrom, total;
  final double units;
  CartSummary(this.positions, this.units, this.subtotal, this.savings, this.deliveryFee, this.freeDeliveryFrom, this.total);
  factory CartSummary.from(Map<String, dynamic> j) =>
      CartSummary(_i(j['positions']), _d(j['units']), _i(j['subtotal']), _i(j['savings']), _i(j['deliveryFee']), _i(j['freeDeliveryFrom']), _i(j['total']));
  static final empty = CartSummary(0, 0, 0, 0, 0, 0, 0);
}

class Cart {
  final List<CartLine> items;
  final CartSummary summary;
  Cart(this.items, this.summary);
  factory Cart.from(Map<String, dynamic> j) => Cart(_list(j['items']).map(CartLine.from).toList(), CartSummary.from(_map(j['summary']) ?? {}));
  static final empty = Cart(const [], CartSummary.empty);
  double qtyOf(int productId) {
    for (final l in items) {
      if (l.productId == productId) return l.quantity;
    }
    return 0;
  }
}

class ScaleLabel {
  final int productId;
  final LText name;
  final double weightKg;
  final int pricePerKg, total, savings;
  final String code;
  ScaleLabel(this.productId, this.name, this.weightKg, this.pricePerKg, this.total, this.savings, this.code);
  factory ScaleLabel.from(Map<String, dynamic> j) =>
      ScaleLabel(_i(j['productId']), LText.from(j['name']), _d(j['weightKg']), _i(j['pricePerKg']), _i(j['total']), _i(j['savings']), _s(j['code']) ?? '');
}

class Address {
  final int id;
  final String title, city, street;
  final String? apartment, entrance, floor;
  final double? lat, lng;
  final bool isDefault;
  Address({required this.id, required this.title, required this.city, required this.street, this.apartment, this.entrance, this.floor, this.lat, this.lng, this.isDefault = false});
  factory Address.from(Map<String, dynamic> j) => Address(
        id: _i(j['id']),
        title: _s(j['title']) ?? '',
        city: _s(j['city']) ?? '',
        street: _s(j['street']) ?? '',
        apartment: _s(j['apartment']),
        entrance: _s(j['entrance']),
        floor: _s(j['floor']),
        lat: j['lat'] == null ? null : _d(j['lat']),
        lng: j['lng'] == null ? null : _d(j['lng']),
        isDefault: j['isDefault'] == true,
      );
  String get line {
    final parts = <String>[city, street];
    if ((apartment ?? '').isNotEmpty) parts.add('${T.of('apartment')} $apartment');
    if ((entrance ?? '').isNotEmpty) parts.add('${T.of('entrance_no')} $entrance');
    if ((floor ?? '').isNotEmpty) parts.add('${T.of('floor')} $floor');
    return parts.where((e) => e.isNotEmpty).join(', ');
  }
}

class Store {
  final int id;
  final String name, city, address;
  final double lat, lng;
  final String? phone;
  final String openTime, closeTime;
  final bool isOpen24h, hasPickup;
  final double? distanceKm;
  Store(this.id, this.name, this.city, this.address, this.lat, this.lng, this.phone, this.openTime, this.closeTime, this.isOpen24h, this.hasPickup, this.distanceKm);
  factory Store.from(Map<String, dynamic> j) => Store(
        _i(j['id']),
        _s(j['name']) ?? '',
        _s(j['city']) ?? '',
        _s(j['address']) ?? '',
        _d(j['lat']),
        _d(j['lng']),
        _s(j['phone']),
        _s(j['openTime']) ?? '',
        _s(j['closeTime']) ?? '',
        j['isOpen24h'] == true,
        j['hasPickup'] != false,
        j['distanceKm'] == null ? null : _d(j['distanceKm']),
      );
  String get hours => isOpen24h ? T.of('open_24') : T.fmt('hours', {'a': openTime, 'b': closeTime});
}

class PromoBanner {
  final int id;
  final LText title;
  final LText? subtitle;
  final String image, placement;
  final String? link;
  PromoBanner(this.id, this.title, this.subtitle, this.image, this.placement, this.link);
  factory PromoBanner.from(Map<String, dynamic> j) =>
      PromoBanner(_i(j['id']), LText.from(j['title']), j['subtitle'] == null ? null : LText.from(j['subtitle']), _s(j['image']) ?? '', _s(j['placement']) ?? 'home_slider', _s(j['link']));
}

class OrderItem {
  final int? productId;
  final LText name;
  final String? image;
  final String unit;
  final int price, total;
  final double quantity, freeUnits;
  OrderItem(this.productId, this.name, this.image, this.unit, this.price, this.quantity, this.freeUnits, this.total);
  factory OrderItem.from(Map<String, dynamic> j) => OrderItem(
        j['productId'] == null ? null : _i(j['productId']),
        LText.from(j['name']),
        _s(j['image']),
        _s(j['unit']) ?? 'piece',
        _i(j['price']),
        _d(j['quantity']),
        _d(j['freeUnits']),
        _i(j['total']),
      );
}

class Order {
  final int id;
  final String number, status, deliveryType, paymentMethod, paymentStatus, contactPhone;
  final Map<String, dynamic>? address;
  final Map<String, dynamic>? store;
  final String? comment, cancelReason;
  final int subtotal, savings, deliveryFee, bonusUsed, total, bonusEarned;
  final List<OrderItem> items;
  final DateTime createdAt;
  Order({
    required this.id,
    required this.number,
    required this.status,
    required this.deliveryType,
    required this.paymentMethod,
    required this.paymentStatus,
    required this.contactPhone,
    this.address,
    this.store,
    this.comment,
    this.cancelReason,
    required this.subtotal,
    required this.savings,
    required this.deliveryFee,
    required this.bonusUsed,
    required this.total,
    required this.bonusEarned,
    required this.items,
    required this.createdAt,
  });
  factory Order.from(Map<String, dynamic> j) => Order(
        id: _i(j['id']),
        number: _s(j['number']) ?? '${j['id']}',
        status: _s(j['status']) ?? 'new',
        deliveryType: _s(j['deliveryType']) ?? 'delivery',
        paymentMethod: _s(j['paymentMethod']) ?? 'cash',
        paymentStatus: _s(j['paymentStatus']) ?? 'pending',
        contactPhone: _s(j['contactPhone']) ?? '',
        address: _map(j['address']),
        store: _map(j['store']),
        comment: _s(j['comment']),
        cancelReason: _s(j['cancelReason']),
        subtotal: _i(j['subtotal']),
        savings: _i(j['savings']),
        deliveryFee: _i(j['deliveryFee']),
        bonusUsed: _i(j['bonusUsed']),
        total: _i(j['total']),
        bonusEarned: _i(j['bonusEarned']),
        items: _list(j['items']).map(OrderItem.from).toList(),
        createdAt: DateTime.tryParse(_s(j['createdAt']) ?? '')?.toLocal() ?? DateTime.now(),
      );
  bool get canCancel => status == 'new' || status == 'confirmed';
}

class BonusTx {
  final int id, amount, balanceAfter;
  final String type, description;
  final DateTime createdAt;
  BonusTx(this.id, this.amount, this.balanceAfter, this.type, this.description, this.createdAt);
  factory BonusTx.from(Map<String, dynamic> j) => BonusTx(_i(j['id']), _i(j['amount']), _i(j['balanceAfter']), _s(j['type']) ?? 'adjust', _s(j['description']) ?? '',
      DateTime.tryParse(_s(j['createdAt']) ?? '')?.toLocal() ?? DateTime.now());
}

class MyBonus {
  final int balance;
  final double rate;
  final Paged<BonusTx> history;
  MyBonus(this.balance, this.rate, this.history);
  factory MyBonus.from(Map<String, dynamic> j) => MyBonus(_i(j['balance']), _d(j['rate'], 0.01), Paged.from(j, BonusTx.from));
}

class ProductLocation {
  final int productId;
  final Section? section;
  final String? shelf;
  final double tx, ty, cx, cy;
  ProductLocation(this.productId, this.section, this.shelf, this.tx, this.ty, this.cx, this.cy);
  factory ProductLocation.from(Map<String, dynamic> j) {
    final t = _map(j['target']) ?? {};
    final c = _map(j['checkout']) ?? {};
    final s = _map(j['section']);
    return ProductLocation(_i(j['productId']), s == null ? null : Section.from(s), _s(j['shelf']), _d(t['x']), _d(t['y']), _d(c['x']), _d(c['y']));
  }
}

class CheckoutLine {
  final int productId;
  final LText name;
  final String unit;
  final int price, total, savings;
  final double quantity, freeUnits;
  final bool scanned;
  CheckoutLine(this.productId, this.name, this.unit, this.price, this.quantity, this.freeUnits, this.total, this.savings, this.scanned);
  factory CheckoutLine.from(Map<String, dynamic> j) => CheckoutLine(
      _i(j['productId']), LText.from(j['name']), _s(j['unit']) ?? 'piece', _i(j['price']), _d(j['quantity']), _d(j['freeUnits']), _i(j['total']), _i(j['savings']), j['scanned'] == true);
}

class CheckoutSession {
  final int id;
  final String status;
  final List<CheckoutLine> items;
  final int scannedCount, positions, runningTotal, subtotal, savings;
  CheckoutSession(this.id, this.status, this.items, this.scannedCount, this.positions, this.runningTotal, this.subtotal, this.savings);
  factory CheckoutSession.from(Map<String, dynamic> j) => CheckoutSession(_i(j['id']), _s(j['status']) ?? 'scanning', _list(j['items']).map(CheckoutLine.from).toList(),
      _i(j['scannedCount']), _i(j['positions']), _i(j['runningTotal']), _i(j['subtotal']), _i(j['savings']));
  bool get allScanned => positions > 0 && scannedCount >= positions;
}

class ReceiptLine {
  final LText name;
  final double quantity;
  final String unit;
  final int price, total;
  ReceiptLine(this.name, this.quantity, this.unit, this.price, this.total);
  factory ReceiptLine.from(Map<String, dynamic> j) => ReceiptLine(LText.from(j['name']), _d(j['quantity']), _s(j['unit']) ?? 'piece', _i(j['price']), _i(j['total']));
}

class Receipt {
  final String number, paymentMethod, note;
  final int orderId, subtotal, savings, bonusUsed, total, bonusEarned, bonusBalance;
  final List<ReceiptLine> items;
  final DateTime paidAt;
  final bool demo;
  Receipt(this.number, this.orderId, this.items, this.subtotal, this.savings, this.bonusUsed, this.total, this.paymentMethod, this.bonusEarned, this.bonusBalance, this.paidAt, this.demo,
      this.note);
  factory Receipt.from(Map<String, dynamic> j) => Receipt(
        _s(j['number']) ?? '',
        _i(j['orderId']),
        _list(j['items']).map(ReceiptLine.from).toList(),
        _i(j['subtotal']),
        _i(j['savings']),
        _i(j['bonusUsed']),
        _i(j['total']),
        _s(j['paymentMethod']) ?? 'card',
        _i(j['bonusEarned']),
        _i(j['bonusBalance']),
        DateTime.tryParse(_s(j['paidAt']) ?? '')?.toLocal() ?? DateTime.now(),
        j['demo'] == true,
        _s(j['note']) ?? '',
      );
}
