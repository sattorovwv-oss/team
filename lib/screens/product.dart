import 'package:flutter/material.dart';
import 'package:provider/provider.dart';

import '../i18n.dart';
import '../models.dart';
import '../state.dart';
import '../theme.dart';
import '../widgets.dart';
import 'store_map.dart';

class ProductScreen extends StatefulWidget {
  final Product product;
  const ProductScreen({super.key, required this.product});
  @override
  State<ProductScreen> createState() => _ProductScreenState();
}

class _ProductScreenState extends State<ProductScreen> {
  late Product p = widget.product;
  List<Product> similar = [];
  Paged<Review>? reviews;

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    final api = context.read<AppState>().api;
    try {
      final fresh = await api.product('${p.id}');
      if (mounted) setState(() => p = fresh);
    } catch (_) {}
    api.similar(p.id).then((v) {
      if (mounted) setState(() => similar = v);
    }).catchError((_) {});
    _loadReviews();
  }

  Future<void> _loadReviews() async {
    try {
      final r = await context.read<AppState>().api.reviews(p.id);
      if (mounted) setState(() => reviews = r);
    } catch (_) {}
  }

  @override
  Widget build(BuildContext context) {
    final st = context.watch<AppState>();
    final inCart = st.cart.qtyOf(p.id);
    return Scaffold(
      backgroundColor: K.paper,
      body: CustomScrollView(slivers: [
        SliverAppBar(
          pinned: true,
          expandedHeight: 320,
          backgroundColor: K.red,
          actions: [Padding(padding: const EdgeInsets.only(right: 8), child: FavButton(p))],
          flexibleSpace: FlexibleSpaceBar(
            background: Hero(tag: 'p${p.id}', child: ProductImage(product: p, radius: 0, iconSize: 110)),
          ),
        ),
        SliverToBoxAdapter(
          child: Padding(
            padding: const EdgeInsets.fromLTRB(16, 16, 16, 0),
            child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
              Wrap(spacing: 6, runSpacing: 6, children: [
                if (p.hasPromo) PromoBadge.of(p),
                if (p.isNew) PromoBadge(T.of('is_new'), color: K.green),
              ]),
              if (p.hasPromo || p.isNew) const SizedBox(height: 10),
              Text(p.name.t, style: const TextStyle(fontSize: 24, fontWeight: FontWeight.w800, height: 1.15)),
              if (p.brand != null) Padding(padding: const EdgeInsets.only(top: 4), child: Text(p.brand!.name, style: const TextStyle(color: K.dim, fontWeight: FontWeight.w600))),
              const SizedBox(height: 8),
              Row(children: [
                Stars(p.rating, size: 18),
                const SizedBox(width: 6),
                Text(p.reviewCount > 0 ? '${p.rating.toStringAsFixed(1)} · ${p.reviewCount}' : T.of('no_reviews'), style: const TextStyle(color: K.dim)),
              ]),
              const SizedBox(height: 16),
              PriceTag(p, size: 32),
              const SizedBox(height: 8),
              Text(p.inStock ? T.fmt('in_stock', {'n': T.qty(p.stock, p.unit)}) : T.of('out_of_stock'),
                  style: TextStyle(color: p.inStock ? K.green : K.red, fontWeight: FontWeight.w600)),
              if (p.promoType == 'one_plus_one')
                Padding(
                  padding: const EdgeInsets.only(top: 8),
                  child: Row(children: [
                    const Icon(Icons.exposure_plus_1, color: K.red),
                    const SizedBox(width: 6),
                    Text(T.of('one_plus_one_hint'), style: const TextStyle(fontWeight: FontWeight.w600)),
                  ]),
                ),
              const SizedBox(height: 18),
              CartControl(p),
              if (inCart > 0) ...[
                const SizedBox(height: 6),
                Center(child: Text('${T.of('in_cart')}: ${T.qty(inCart, p.unit)}', style: const TextStyle(color: K.dim))),
              ],
              const SizedBox(height: 10),
              Row(children: [
                Expanded(
                  child: OutlinedButton.icon(
                    onPressed: () => Navigator.of(context).push(MaterialPageRoute(builder: (_) => StoreMapScreen(findProduct: p))),
                    icon: const Icon(Icons.place_outlined, color: K.red),
                    label: Text(T.of('where')),
                  ),
                ),
                if (p.isWeighed && p.inStock) ...[
                  const SizedBox(width: 10),
                  Expanded(
                    child: OutlinedButton.icon(
                      onPressed: () => showWeighSheet(context, p),
                      icon: const Icon(Icons.scale_outlined, color: K.red),
                      label: FittedBox(child: Text(T.of('weigh'))),
                    ),
                  ),
                ],
              ]),
              const SizedBox(height: 20),
              _info(),
              if (p.description != null && !p.description!.isEmpty) ...[
                const SizedBox(height: 20),
                Text(T.of('description'), style: const TextStyle(fontSize: 18, fontWeight: FontWeight.w800)),
                const SizedBox(height: 6),
                Text(p.description!.t, style: const TextStyle(fontSize: 15, height: 1.4)),
              ],
              const SizedBox(height: 20),
              _reviews(),
            ]),
          ),
        ),
        if (similar.isNotEmpty) ...[
          SliverToBoxAdapter(child: SectionTitle(T.of('similar'))),
          SliverToBoxAdapter(child: HProducts(similar)),
        ],
        const SliverToBoxAdapter(child: SizedBox(height: 32)),
      ]),
    );
  }

  Widget _info() {
    final rows = <(String, String)>[
      if (p.section != null) (T.of('section'), p.section!.name.t),
      if ((p.shelf ?? '').isNotEmpty) (T.of('shelf'), p.shelf!),
      if (p.brand != null) (T.of('brand'), p.brand!.name),
      if ((p.size ?? '').isNotEmpty) (T.of('size'), p.size!),
      if ((p.barcode ?? '').isNotEmpty) ('EAN', p.barcode!),
    ];
    if (rows.isEmpty) return const SizedBox();
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 8),
      decoration: BoxDecoration(color: K.cream, borderRadius: BorderRadius.circular(12)),
      child: Column(children: [for (final r in rows) KvRow(r.$1, r.$2)]),
    );
  }

  Widget _reviews() {
    final r = reviews;
    return Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
      Row(children: [
        Expanded(child: Text('${T.of('reviews')}${r != null && r.total > 0 ? ' (${r.total})' : ''}', style: const TextStyle(fontSize: 18, fontWeight: FontWeight.w800))),
        TextButton.icon(onPressed: _writeReview, icon: const Icon(Icons.rate_review_outlined), label: Text(T.of('write_review'))),
      ]),
      if (r == null)
        const Loading()
      else if (r.items.isEmpty)
        Padding(padding: const EdgeInsets.symmetric(vertical: 8), child: Text(T.of('no_reviews'), style: const TextStyle(color: K.dim)))
      else
        for (final rv in r.items.take(10)) _ReviewTile(rv, onDelete: _deleteReview),
    ]);
  }

  Future<void> _deleteReview(Review rv) async {
    try {
      await context.read<AppState>().api.deleteReview(rv.id);
      await _loadReviews();
    } catch (e) {
      if (mounted) showErr(context, e);
    }
  }

  Future<void> _writeReview() async {
    if (!await requireLogin(context)) return;
    if (!mounted) return;
    final ok = await showModalBottomSheet<bool>(
      context: context,
      isScrollControlled: true,
      showDragHandle: true,
      backgroundColor: K.paper,
      builder: (_) => _ReviewSheet(p),
    );
    if (ok == true && mounted) {
      final api = context.read<AppState>().api;
      await _loadReviews();
      try {
        final fresh = await api.product('${p.id}');
        if (mounted) setState(() => p = fresh);
      } catch (_) {}
    }
  }
}

class _ReviewTile extends StatelessWidget {
  final Review r;
  final void Function(Review) onDelete;
  const _ReviewTile(this.r, {required this.onDelete});
  @override
  Widget build(BuildContext context) {
    final me = context.select<AppState, int?>((s) => s.user?.id);
    final d = r.createdAt.toLocal();
    return Container(
      margin: const EdgeInsets.only(bottom: 8),
      padding: const EdgeInsets.all(12),
      decoration: BoxDecoration(color: Colors.white, borderRadius: BorderRadius.circular(12), border: Border.all(color: K.line)),
      child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
        Row(children: [
          CircleAvatar(radius: 14, backgroundColor: K.redL, child: Text((r.userName ?? '?').characters.first.toUpperCase(), style: const TextStyle(color: K.red, fontSize: 13))),
          const SizedBox(width: 8),
          Expanded(child: Text(r.userName ?? '—', style: const TextStyle(fontWeight: FontWeight.w700))),
          Text('${d.day.toString().padLeft(2, '0')}.${d.month.toString().padLeft(2, '0')}.${d.year}', style: const TextStyle(color: K.dim, fontSize: 12)),
          if (me != null && me == r.userId)
            IconButton(visualDensity: VisualDensity.compact, icon: const Icon(Icons.delete_outline, size: 20), onPressed: () => onDelete(r)),
        ]),
        const SizedBox(height: 6),
        Stars(r.rating.toDouble()),
        if ((r.comment ?? '').isNotEmpty) Padding(padding: const EdgeInsets.only(top: 6), child: Text(r.comment!)),
      ]),
    );
  }
}

class _ReviewSheet extends StatefulWidget {
  final Product p;
  const _ReviewSheet(this.p);
  @override
  State<_ReviewSheet> createState() => _ReviewSheetState();
}

class _ReviewSheetState extends State<_ReviewSheet> {
  int rating = 5;
  final c = TextEditingController();
  bool busy = false;

  @override
  Widget build(BuildContext context) => Padding(
        padding: EdgeInsets.fromLTRB(16, 0, 16, MediaQuery.of(context).viewInsets.bottom + 16),
        child: SafeArea(
          child: Column(mainAxisSize: MainAxisSize.min, crossAxisAlignment: CrossAxisAlignment.stretch, children: [
            Text(widget.p.name.t, style: const TextStyle(fontSize: 18, fontWeight: FontWeight.w800)),
            const SizedBox(height: 12),
            Row(
              mainAxisAlignment: MainAxisAlignment.center,
              children: List.generate(
                  5,
                  (i) => IconButton(
                        iconSize: 40,
                        onPressed: () => setState(() => rating = i + 1),
                        icon: Icon(i < rating ? Icons.star_rounded : Icons.star_outline_rounded, color: const Color(0xFFF2A900)),
                      )),
            ),
            const SizedBox(height: 8),
            TextField(controller: c, maxLines: 3, decoration: InputDecoration(hintText: T.of('your_comment'))),
            const SizedBox(height: 14),
            FilledButton(
              onPressed: busy
                  ? null
                  : () async {
                      setState(() => busy = true);
                      try {
                        await context.read<AppState>().api.addReview(widget.p.id, rating, c.text.trim());
                        if (context.mounted) Navigator.pop(context, true);
                      } catch (e) {
                        if (context.mounted) showErr(context, e);
                        setState(() => busy = false);
                      }
                    },
              child: Text(T.of('send')),
            ),
          ]),
        ),
      );
}

// ------------------------------------------------------------------ весы («Tarozida tortish»)

Future<void> showWeighSheet(BuildContext context, Product p) async {
  if (!await requireLogin(context)) return;
  if (!context.mounted) return;
  await showModalBottomSheet(
    context: context,
    isScrollControlled: true,
    showDragHandle: true,
    backgroundColor: K.rail,
    builder: (_) => _WeighSheet(p),
  );
}

class _WeighSheet extends StatefulWidget {
  final Product p;
  const _WeighSheet(this.p);
  @override
  State<_WeighSheet> createState() => _WeighSheetState();
}

class _WeighSheetState extends State<_WeighSheet> {
  late double kg = widget.p.step < 1 ? widget.p.step * 2 : 1;
  ScaleLabel? label;
  bool busy = false;

  @override
  Widget build(BuildContext context) {
    final p = widget.p;
    final step = p.step < 0.1 ? 0.1 : p.step;
    final max = (p.stock < 10 ? p.stock : 10).clamp(step, 100).toDouble();
    return SafeArea(
      child: Padding(
        padding: const EdgeInsets.fromLTRB(16, 0, 16, 16),
        child: Column(mainAxisSize: MainAxisSize.min, crossAxisAlignment: CrossAxisAlignment.stretch, children: [
          Row(children: [
            const Icon(Icons.scale, color: K.yellow),
            const SizedBox(width: 8),
            Text(T.of('weigh'), style: const TextStyle(color: K.onRail, fontSize: 20, fontWeight: FontWeight.w800)),
          ]),
          const SizedBox(height: 14),
          // дисплей весов
          Container(
            padding: const EdgeInsets.symmetric(vertical: 14, horizontal: 16),
            decoration: BoxDecoration(color: const Color(0xFF0E1A10), borderRadius: BorderRadius.circular(10), border: Border.all(color: K.railL, width: 3)),
            child: Row(children: [
              Text(kg.toStringAsFixed(3), style: const TextStyle(fontFamily: K.till, color: Color(0xFF7CFF7C), fontSize: 40, fontWeight: FontWeight.w700)),
              const Text(' kg', style: TextStyle(fontFamily: K.till, color: Color(0xFF7CFF7C), fontSize: 20)),
              const Spacer(),
              Column(crossAxisAlignment: CrossAxisAlignment.end, children: [
                Text(T.number(p.price), style: const TextStyle(fontFamily: K.till, color: Color(0xFF7CFF7C), fontSize: 16)),
                Text(T.number((p.price * kg).round()), style: const TextStyle(fontFamily: K.till, color: Color(0xFF7CFF7C), fontSize: 22, fontWeight: FontWeight.w700)),
              ]),
            ]),
          ),
          Slider(
            value: kg.clamp(step, max),
            min: step,
            max: max,
            divisions: ((max - step) / step).round().clamp(1, 200),
            activeColor: K.yellow,
            onChanged: busy ? null : (v) => setState(() => kg = (v / step).round() * step),
          ),
          if (label != null) _LabelTicket(label!),
          const SizedBox(height: 10),
          FilledButton.icon(
            style: FilledButton.styleFrom(backgroundColor: K.yellow, foregroundColor: K.ink),
            onPressed: busy
                ? null
                : () async {
                    setState(() => busy = true);
                    final st = context.read<AppState>();
                    try {
                      final (l, cart) = await st.api.weigh(p.id, double.parse(kg.toStringAsFixed(3)), addToCart: true);
                      if (cart != null) st.cartFromServer(cart);
                      setState(() => label = l);
                      if (context.mounted) toast(context, T.of('added'));
                    } catch (e) {
                      if (context.mounted) showErr(context, e);
                    } finally {
                      if (mounted) setState(() => busy = false);
                    }
                  },
            icon: const Icon(Icons.print_outlined),
            label: Text(T.of('weigh_add')),
          ),
        ]),
      ),
    );
  }
}

class _LabelTicket extends StatelessWidget {
  final ScaleLabel l;
  const _LabelTicket(this.l);
  @override
  Widget build(BuildContext context) => Container(
        margin: const EdgeInsets.only(top: 4),
        padding: const EdgeInsets.all(14),
        decoration: const ShapeDecoration(color: Colors.white, shape: TicketBorder(notch: 9)),
        child: DefaultTextStyle(
          style: const TextStyle(fontFamily: K.till, color: K.ink, fontSize: 14),
          child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
            Text(l.name.t, style: const TextStyle(fontWeight: FontWeight.w700, fontSize: 16)),
            const SizedBox(height: 6),
            KvRow(T.of('weight'), '${l.weightKg.toStringAsFixed(3)} kg'),
            KvRow(T.of('price_per_kg'), T.money(l.pricePerKg)),
            if (l.savings > 0) KvRow(T.of('savings'), T.money(l.savings), color: K.green),
            KvRow(T.of('total'), T.money(l.total), bold: true),
            const SizedBox(height: 6),
            Center(child: _Barcode(l.code)),
            Center(child: Text(l.code, style: const TextStyle(fontSize: 12, letterSpacing: 2))),
          ]),
        ),
      );
}

class _Barcode extends StatelessWidget {
  final String code;
  const _Barcode(this.code);
  @override
  Widget build(BuildContext context) => SizedBox(height: 42, width: 220, child: CustomPaint(painter: _BarcodePainter(code)));
}

class _BarcodePainter extends CustomPainter {
  final String code;
  _BarcodePainter(this.code);
  @override
  void paint(Canvas canvas, Size size) {
    final paint = Paint()..color = K.ink;
    final bits = <bool>[];
    for (final c in code.codeUnits) {
      for (var b = 0; b < 7; b++) {
        bits.add(((c >> b) & 1) == 1);
      }
      bits.add(false);
    }
    if (bits.isEmpty) return;
    final w = size.width / bits.length;
    for (var i = 0; i < bits.length; i++) {
      if (bits[i]) canvas.drawRect(Rect.fromLTWH(i * w, 0, w, size.height), paint);
    }
  }

  @override
  bool shouldRepaint(_BarcodePainter o) => o.code != code;
}
