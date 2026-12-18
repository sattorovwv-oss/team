import 'package:flutter/material.dart';
import 'package:provider/provider.dart';

import 'api.dart';
import 'i18n.dart';
import 'models.dart';
import 'screens/auth.dart';
import 'screens/product.dart';
import 'state.dart';
import 'theme.dart';

// ---------------------------------------------------------------- helpers

void toast(BuildContext context, String msg, {bool error = false}) {
  final m = ScaffoldMessenger.maybeOf(context);
  m?.hideCurrentSnackBar();
  m?.showSnackBar(SnackBar(
    content: Text(msg),
    backgroundColor: error ? K.redD : K.rail,
    duration: Duration(milliseconds: error ? 3500 : 1600),
  ));
}

void showErr(BuildContext context, Object e) => toast(context, e is ApiError ? e.message : '$e', error: true);

/// Открывает вход, если пользователь не авторизован. Возвращает true, если авторизован.
Future<bool> requireLogin(BuildContext context) async {
  final st = context.read<AppState>();
  if (st.loggedIn) return true;
  await Navigator.of(context).push(MaterialPageRoute(builder: (_) => const AuthScreen()));
  return st.loggedIn;
}

void openProduct(BuildContext context, Product p) =>
    Navigator.of(context).push(MaterialPageRoute(builder: (_) => ProductScreen(product: p)));

// ---------------------------------------------------------------- ticket shape (как .tk на сайте)

class TicketBorder extends OutlinedBorder {
  final double notch;
  final double radius;
  const TicketBorder({this.notch = 7, this.radius = 4, super.side});

  @override
  TicketBorder copyWith({BorderSide? side}) => TicketBorder(notch: notch, radius: radius, side: side ?? this.side);

  @override
  EdgeInsetsGeometry get dimensions => EdgeInsets.all(side.width);

  Path _path(Rect r) {
    final n = notch;
    final p = Path()..moveTo(r.left + n, r.top);
    p.lineTo(r.right - n, r.top);
    p.arcToPoint(Offset(r.right, r.top + n), radius: Radius.circular(n), clockwise: false);
    p.lineTo(r.right, r.bottom - n);
    p.arcToPoint(Offset(r.right - n, r.bottom), radius: Radius.circular(n), clockwise: false);
    p.lineTo(r.left + n, r.bottom);
    p.arcToPoint(Offset(r.left, r.bottom - n), radius: Radius.circular(n), clockwise: false);
    p.lineTo(r.left, r.top + n);
    p.arcToPoint(Offset(r.left + n, r.top), radius: Radius.circular(n), clockwise: false);
    return p..close();
  }

  @override
  Path getInnerPath(Rect rect, {TextDirection? textDirection}) => _path(rect.deflate(side.width));
  @override
  Path getOuterPath(Rect rect, {TextDirection? textDirection}) => _path(rect);
  @override
  void paint(Canvas canvas, Rect rect, {TextDirection? textDirection}) {
    if (side.style == BorderStyle.none) return;
    canvas.drawPath(_path(rect.deflate(side.width / 2)), side.toPaint());
  }

  @override
  TicketBorder scale(double t) => TicketBorder(notch: notch * t, radius: radius * t, side: side.scale(t));
}

// ---------------------------------------------------------------- product image

class ProductImage extends StatelessWidget {
  final Product? product;
  final String? image;
  final String? colorHex;
  final String? icon;
  final double radius;
  final double iconSize;
  const ProductImage({super.key, this.product, this.image, this.colorHex, this.icon, this.radius = 12, this.iconSize = 44});

  @override
  Widget build(BuildContext context) {
    final url = Api.imageUrl(image ?? ((product?.images.isNotEmpty ?? false) ? product!.images.first : null));
    final ph = _Placeholder(color: K.hex(colorHex ?? product?.colorHex, K.red), icon: K.icon(icon ?? product?.iconName), size: iconSize, label: product?.name.t);
    return ClipRRect(
      borderRadius: BorderRadius.circular(radius),
      child: url == null
          ? ph
          : Image.network(url, fit: BoxFit.cover, errorBuilder: (_, _, _) => ph, loadingBuilder: (c, w, p) => p == null ? w : ph),
    );
  }
}

class _Placeholder extends StatelessWidget {
  final Color color;
  final IconData icon;
  final double size;
  final String? label;
  const _Placeholder({required this.color, required this.icon, required this.size, this.label});

  @override
  Widget build(BuildContext context) {
    final hsl = HSLColor.fromColor(color);
    final light = hsl.withLightness((hsl.lightness + 0.32).clamp(0, 0.93)).toColor();
    final mid = hsl.withLightness((hsl.lightness + 0.15).clamp(0, 0.85)).toColor();
    return DecoratedBox(
      decoration: BoxDecoration(gradient: LinearGradient(begin: Alignment.topLeft, end: Alignment.bottomRight, colors: [light, mid])),
      child: Stack(fit: StackFit.expand, children: [
        Positioned(right: -size * .3, bottom: -size * .3, child: Icon(icon, size: size * 2.2, color: Colors.white.withValues(alpha: .25))),
        Center(child: Icon(icon, size: size, color: color.withValues(alpha: .85))),
      ]),
    );
  }
}

// ---------------------------------------------------------------- price / badges

class PriceTag extends StatelessWidget {
  final Product p;
  final double size;
  const PriceTag(this.p, {super.key, this.size = 20});

  @override
  Widget build(BuildContext context) {
    final yellow = p.hasPromo || p.oldPrice != null;
    return Column(crossAxisAlignment: CrossAxisAlignment.start, mainAxisSize: MainAxisSize.min, children: [
      if (p.oldPrice != null && p.oldPrice! > p.price)
        Row(children: [
          Text(T.money(p.oldPrice!),
              style: TextStyle(fontSize: size * .6, color: K.dim, decoration: TextDecoration.lineThrough, decorationColor: K.red, decorationThickness: 2)),
          if (p.discountPercent > 0) ...[
            const SizedBox(width: 6),
            Container(
              padding: const EdgeInsets.symmetric(horizontal: 5, vertical: 1),
              decoration: BoxDecoration(color: K.red, borderRadius: BorderRadius.circular(4)),
              child: Text('−${p.discountPercent}%', style: TextStyle(color: Colors.white, fontSize: size * .55, fontWeight: FontWeight.w700)),
            ),
          ],
        ]),
      const SizedBox(height: 2),
      Container(
        padding: EdgeInsets.symmetric(horizontal: yellow ? 8 : 0, vertical: yellow ? 3 : 0),
        decoration: yellow ? const ShapeDecoration(color: K.yellow, shape: TicketBorder(notch: 5)) : null,
        child: Text.rich(
          TextSpan(children: [
            TextSpan(text: T.number(p.price), style: TextStyle(fontSize: size, fontWeight: FontWeight.w800, fontStyle: FontStyle.italic, height: 1.1)),
            TextSpan(
                text: ' ${T.of('sum')}${p.unit != 'piece' ? '/${T.unitLabel(p.unit)}' : ''}',
                style: TextStyle(fontSize: size * .55, fontWeight: FontWeight.w600)),
          ]),
          maxLines: 1,
          overflow: TextOverflow.ellipsis,
          style: const TextStyle(color: K.ink),
        ),
      ),
    ]);
  }
}

class PromoBadge extends StatelessWidget {
  final String text;
  final Color color;
  final Color fg;
  const PromoBadge(this.text, {super.key, this.color = K.red, this.fg = Colors.white});

  factory PromoBadge.of(Product p) {
    switch (p.promoType) {
      case 'one_plus_one':
        return PromoBadge(p.promoText, color: K.yellow, fg: K.ink);
      case 'kassada_arzon':
        return PromoBadge(p.promoText, color: K.green);
      case 'super_narx':
        return PromoBadge(p.promoText, color: K.ink, fg: K.yellow);
      default:
        return PromoBadge(p.promoText);
    }
  }

  @override
  Widget build(BuildContext context) => Container(
        padding: const EdgeInsets.symmetric(horizontal: 7, vertical: 3),
        decoration: BoxDecoration(color: color, borderRadius: BorderRadius.circular(6)),
        child: Text(text, style: TextStyle(color: fg, fontSize: 11, fontWeight: FontWeight.w700)),
      );
}

class Stars extends StatelessWidget {
  final double rating;
  final double size;
  const Stars(this.rating, {super.key, this.size = 14});
  @override
  Widget build(BuildContext context) => Row(
      mainAxisSize: MainAxisSize.min,
      children: List.generate(
          5,
          (i) => Icon(rating >= i + .75 ? Icons.star_rounded : (rating >= i + .25 ? Icons.star_half_rounded : Icons.star_outline_rounded),
              size: size, color: const Color(0xFFF2A900))));
}

// ---------------------------------------------------------------- qty stepper

class QtyStepper extends StatelessWidget {
  final double qty;
  final String unit;
  final VoidCallback? onMinus, onPlus;
  final bool busy;
  final bool dense;
  const QtyStepper({super.key, required this.qty, required this.unit, this.onMinus, this.onPlus, this.busy = false, this.dense = false});

  @override
  Widget build(BuildContext context) {
    final h = dense ? 36.0 : 44.0;
    return Container(
      height: h,
      decoration: BoxDecoration(color: K.red, borderRadius: BorderRadius.circular(10)),
      child: Row(mainAxisSize: MainAxisSize.min, children: [
        _b(Icons.remove, busy ? null : onMinus, h),
        Expanded(
          child: Center(
            child: busy
                ? const SizedBox(width: 16, height: 16, child: CircularProgressIndicator(strokeWidth: 2, color: Colors.white))
                : FittedBox(child: Text(T.qty(qty, unit), style: const TextStyle(color: Colors.white, fontWeight: FontWeight.w700))),
          ),
        ),
        _b(Icons.add, busy ? null : onPlus, h),
      ]),
    );
  }

  Widget _b(IconData i, VoidCallback? f, double h) => SizedBox(
        width: h,
        height: h,
        child: IconButton(padding: EdgeInsets.zero, onPressed: f, icon: Icon(i, color: Colors.white, size: 20)),
      );
}

/// Кнопка «Savatga» / степпер количества — общая для карточки и экрана товара.
class CartControl extends StatefulWidget {
  final Product product;
  final bool dense;
  const CartControl(this.product, {super.key, this.dense = false});
  @override
  State<CartControl> createState() => _CartControlState();
}

class _CartControlState extends State<CartControl> {
  bool busy = false;

  Future<void> _run(Future<void> Function() f) async {
    if (!await requireLogin(context)) return;
    if (!mounted) return;
    setState(() => busy = true);
    try {
      await f();
    } catch (e) {
      if (mounted) showErr(context, e);
    } finally {
      if (mounted) setState(() => busy = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final st = context.watch<AppState>();
    final p = widget.product;
    final q = st.cart.qtyOf(p.id);
    if (!p.inStock && q == 0) {
      return SizedBox(
        height: widget.dense ? 36 : 44,
        width: double.infinity,
        child: OutlinedButton(onPressed: null, style: OutlinedButton.styleFrom(minimumSize: Size.zero), child: Text(T.of('out_of_stock'), style: const TextStyle(fontSize: 13))),
      );
    }
    if (q > 0) {
      final step = p.step;
      return QtyStepper(
        qty: q,
        unit: p.unit,
        busy: busy,
        dense: widget.dense,
        onMinus: () => _run(() => st.setQty(p, _round(q - step))),
        onPlus: () => _run(() => st.setQty(p, _round(q + step))),
      );
    }
    return SizedBox(
      height: widget.dense ? 36 : 44,
      width: double.infinity,
      child: FilledButton.icon(
        style: FilledButton.styleFrom(minimumSize: Size.zero, padding: const EdgeInsets.symmetric(horizontal: 8), textStyle: TextStyle(fontSize: widget.dense ? 13 : 15, fontWeight: FontWeight.w700)),
        onPressed: busy ? null : () => _run(() => st.addToCart(p)),
        icon: busy
            ? const SizedBox(width: 16, height: 16, child: CircularProgressIndicator(strokeWidth: 2, color: Colors.white))
            : Icon(Icons.add_shopping_cart, size: widget.dense ? 16 : 20),
        label: Text(T.of('to_cart')),
      ),
    );
  }

  double _round(double v) => (v * 1000).roundToDouble() / 1000;
}

class FavButton extends StatelessWidget {
  final Product product;
  final double size;
  const FavButton(this.product, {super.key, this.size = 22});

  @override
  Widget build(BuildContext context) {
    final st = context.watch<AppState>();
    final fav = st.isFav(product);
    return Material(
      color: Colors.white.withValues(alpha: .9),
      shape: const CircleBorder(),
      child: InkWell(
        customBorder: const CircleBorder(),
        onTap: () async {
          if (!await requireLogin(context)) return;
          try {
            await st.toggleFav(product);
          } catch (e) {
            if (context.mounted) showErr(context, e);
          }
        },
        child: Padding(
          padding: const EdgeInsets.all(6),
          child: Icon(fav ? Icons.favorite : Icons.favorite_border, color: fav ? K.red : K.dim, size: size),
        ),
      ),
    );
  }
}

// ---------------------------------------------------------------- product card

class ProductCard extends StatelessWidget {
  final Product p;
  const ProductCard(this.p, {super.key});

  @override
  Widget build(BuildContext context) {
    return Card(
      clipBehavior: Clip.antiAlias,
      child: InkWell(
        onTap: () => openProduct(context, p),
        child: Padding(
          padding: const EdgeInsets.all(8),
          child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
            AspectRatio(
              aspectRatio: 1.15,
              child: Stack(fit: StackFit.expand, children: [
                Hero(tag: 'p${p.id}', child: ProductImage(product: p)),
                Positioned(top: 6, left: 6, right: 40, child: Wrap(spacing: 4, runSpacing: 4, children: [
                  if (p.hasPromo) PromoBadge.of(p),
                  if (p.isNew) PromoBadge(T.of('is_new'), color: K.green),
                ])),
                Positioned(top: 4, right: 4, child: FavButton(p, size: 18)),
              ]),
            ),
            const SizedBox(height: 8),
            Text(p.name.t, maxLines: 2, overflow: TextOverflow.ellipsis, style: const TextStyle(fontWeight: FontWeight.w600, fontSize: 14, height: 1.2)),
            if (p.reviewCount > 0)
              Padding(
                padding: const EdgeInsets.only(top: 3),
                child: Row(children: [Stars(p.rating, size: 12), const SizedBox(width: 4), Text('${p.reviewCount}', style: const TextStyle(fontSize: 11, color: K.dim))]),
              ),
            const Spacer(),
            PriceTag(p, size: 18),
            const SizedBox(height: 8),
            CartControl(p, dense: true),
          ]),
        ),
      ),
    );
  }
}

SliverGridDelegate productGrid(BuildContext context) => SliverGridDelegateWithMaxCrossAxisExtent(
      maxCrossAxisExtent: 220,
      mainAxisExtent: 330,
      crossAxisSpacing: 10,
      mainAxisSpacing: 10,
    );

class HProducts extends StatelessWidget {
  final List<Product> items;
  const HProducts(this.items, {super.key});
  @override
  Widget build(BuildContext context) => SizedBox(
        height: 330,
        child: ListView.separated(
          scrollDirection: Axis.horizontal,
          padding: const EdgeInsets.symmetric(horizontal: 16),
          itemCount: items.length,
          separatorBuilder: (_, _) => const SizedBox(width: 10),
          itemBuilder: (_, i) => SizedBox(width: 170, child: ProductCard(items[i])),
        ),
      );
}

// ---------------------------------------------------------------- states

class Loading extends StatelessWidget {
  const Loading({super.key});
  @override
  Widget build(BuildContext context) => const Center(child: Padding(padding: EdgeInsets.all(24), child: CircularProgressIndicator(color: K.red)));
}

class ErrorView extends StatelessWidget {
  final Object error;
  final VoidCallback onRetry;
  const ErrorView(this.error, this.onRetry, {super.key});
  @override
  Widget build(BuildContext context) => Center(
        child: Padding(
          padding: const EdgeInsets.all(24),
          child: Column(mainAxisSize: MainAxisSize.min, children: [
            const Icon(Icons.cloud_off, size: 48, color: K.dim),
            const SizedBox(height: 12),
            Text(error is ApiError ? (error as ApiError).message : '$error', textAlign: TextAlign.center, style: const TextStyle(color: K.dim)),
            const SizedBox(height: 16),
            FilledButton(onPressed: onRetry, child: Text(T.of('retry'))),
          ]),
        ),
      );
}

class EmptyView extends StatelessWidget {
  final IconData icon;
  final String title;
  final String? subtitle;
  final Widget? action;
  const EmptyView({super.key, required this.icon, required this.title, this.subtitle, this.action});
  @override
  Widget build(BuildContext context) => Center(
        child: Padding(
          padding: const EdgeInsets.all(32),
          child: Column(mainAxisSize: MainAxisSize.min, children: [
            Container(
              padding: const EdgeInsets.all(22),
              decoration: const BoxDecoration(color: K.redL, shape: BoxShape.circle),
              child: Icon(icon, size: 48, color: K.red),
            ),
            const SizedBox(height: 16),
            Text(title, textAlign: TextAlign.center, style: const TextStyle(fontSize: 18, fontWeight: FontWeight.w700)),
            if (subtitle != null) ...[const SizedBox(height: 6), Text(subtitle!, textAlign: TextAlign.center, style: const TextStyle(color: K.dim))],
            if (action != null) ...[const SizedBox(height: 20), action!],
          ]),
        ),
      );
}

/// FutureBuilder с загрузкой, ошибкой и «повторить».
class Async<V> extends StatefulWidget {
  final Future<V> Function() load;
  final Widget Function(BuildContext, V, Future<void> Function() reload) builder;
  const Async({super.key, required this.load, required this.builder});
  @override
  State<Async<V>> createState() => _AsyncState<V>();
}

class _AsyncState<V> extends State<Async<V>> {
  late Future<V> f;
  @override
  void initState() {
    super.initState();
    f = widget.load();
  }

  Future<void> _reload() async {
    final nf = widget.load();
    setState(() => f = nf);
    try {
      await nf;
    } catch (_) {}
  }

  @override
  Widget build(BuildContext context) => FutureBuilder<V>(
        future: f,
        builder: (c, s) {
          if (s.hasError) return ErrorView(s.error!, _reload);
          if (!s.hasData) return const Loading();
          return widget.builder(c, s.data as V, _reload);
        },
      );
}

class SectionTitle extends StatelessWidget {
  final String text;
  final VoidCallback? onMore;
  const SectionTitle(this.text, {super.key, this.onMore});
  @override
  Widget build(BuildContext context) => Padding(
        padding: const EdgeInsets.fromLTRB(16, 20, 8, 10),
        child: Row(children: [
          Expanded(child: Text(text, style: const TextStyle(fontSize: 20, fontWeight: FontWeight.w800))),
          if (onMore != null)
            TextButton(onPressed: onMore, child: Row(mainAxisSize: MainAxisSize.min, children: [Text(T.of('see_all')), const Icon(Icons.chevron_right, size: 18)])),
        ]),
      );
}

class KvRow extends StatelessWidget {
  final String k;
  final String v;
  final bool bold;
  final Color? color;
  const KvRow(this.k, this.v, {super.key, this.bold = false, this.color});
  @override
  Widget build(BuildContext context) {
    final st = TextStyle(fontSize: bold ? 18 : 15, fontWeight: bold ? FontWeight.w800 : FontWeight.w500, color: color);
    return Padding(
      padding: const EdgeInsets.symmetric(vertical: 3),
      child: Row(children: [Expanded(child: Text(k, style: st.copyWith(color: color ?? (bold ? K.ink : K.dim)))), Text(v, style: st)]),
    );
  }
}
