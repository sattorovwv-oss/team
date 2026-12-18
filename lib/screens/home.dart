import 'dart:async';

import 'package:flutter/material.dart';
import 'package:provider/provider.dart';

import '../api.dart';
import '../i18n.dart';
import '../main.dart' show Logo;
import '../models.dart';
import '../state.dart';
import '../theme.dart';
import '../widgets.dart';
import 'bonus.dart';
import 'catalog.dart';

class HomeData {
  final List<PromoBanner> banners;
  final List<Category> categories;
  final List<Product> deals, fresh, popular;
  HomeData(this.banners, this.categories, this.deals, this.fresh, this.popular);
}

class HomeScreen extends StatelessWidget {
  const HomeScreen({super.key});

  Future<HomeData> _load(AppState st) async {
    final r = await Future.wait([
      st.api.banners().catchError((_) => <PromoBanner>[]),
      st.loadCategories(force: true),
      st.api.products(onSale: true, limit: 12, sortBy: 'discount'),
      st.api.products(isNew: true, limit: 12),
      st.api.products(sortBy: 'rating', limit: 12),
    ]);
    return HomeData(r[0] as List<PromoBanner>, r[1] as List<Category>, (r[2] as Paged<Product>).items, (r[3] as Paged<Product>).items, (r[4] as Paged<Product>).items);
  }

  @override
  Widget build(BuildContext context) {
    final st = context.read<AppState>();
    return Scaffold(
      body: Async<HomeData>(
        load: () => _load(st),
        builder: (context, d, reload) => RefreshIndicator(
          color: K.red,
          onRefresh: reload,
          child: CustomScrollView(slivers: [
            SliverAppBar(
              pinned: true,
              expandedHeight: 124,
              backgroundColor: K.red,
              title: const Logo(size: 34, light: true),
              actions: [
                IconButton(
                  tooltip: T.of('enter_store'),
                  icon: const Icon(Icons.view_in_ar, color: K.yellow),
                  onPressed: () => st.setInShell(false),
                ),
              ],
              bottom: PreferredSize(
                preferredSize: const Size.fromHeight(64),
                child: Padding(padding: const EdgeInsets.fromLTRB(16, 0, 16, 12), child: _SearchBox()),
              ),
            ),
            SliverToBoxAdapter(child: _Banners(d.banners.where((b) => b.placement == 'home_slider').toList())),
            SliverToBoxAdapter(child: _PromoChips()),
            SliverToBoxAdapter(child: _WalkCard()),
            const SliverToBoxAdapter(child: _BonusStrip()),
            SliverToBoxAdapter(child: SectionTitle(T.of('categories'), onMore: () => st.tab.value = 1)),
            SliverToBoxAdapter(child: _CategoryRow(d.categories)),
            if (d.deals.isNotEmpty) ...[
              SliverToBoxAdapter(child: SectionTitle(T.of('deals'), onMore: () => _list(context, T.of('deals'), const ProductQuery(onSale: true, sortBy: 'discount')))),
              SliverToBoxAdapter(child: HProducts(d.deals)),
            ],
            for (final b in d.banners.where((b) => b.placement == 'home_middle'))
              SliverToBoxAdapter(child: Padding(padding: const EdgeInsets.fromLTRB(16, 20, 16, 0), child: SizedBox(height: 110, child: _BannerTile(b, compact: true)))),
            if (d.fresh.isNotEmpty) ...[
              SliverToBoxAdapter(child: SectionTitle(T.of('new_items'), onMore: () => _list(context, T.of('new_items'), const ProductQuery(isNew: true)))),
              SliverToBoxAdapter(child: HProducts(d.fresh)),
            ],
            if (d.popular.isNotEmpty) ...[
              SliverToBoxAdapter(child: SectionTitle(T.of('popular'), onMore: () => _list(context, T.of('popular'), const ProductQuery(sortBy: 'rating')))),
              SliverToBoxAdapter(child: HProducts(d.popular)),
            ],
            const SliverToBoxAdapter(child: SizedBox(height: 24)),
          ]),
        ),
      ),
    );
  }

  static void _list(BuildContext context, String title, ProductQuery q) =>
      Navigator.of(context).push(MaterialPageRoute(builder: (_) => ProductListScreen(title: title, query: q)));
}

class _SearchBox extends StatelessWidget {
  @override
  Widget build(BuildContext context) => Material(
        color: Colors.white,
        borderRadius: BorderRadius.circular(12),
        child: InkWell(
          borderRadius: BorderRadius.circular(12),
          onTap: () => Navigator.of(context).push(MaterialPageRoute(builder: (_) => ProductListScreen(title: T.of('search_hint'), query: const ProductQuery(), searchMode: true))),
          child: SizedBox(
            height: 48,
            child: Row(children: [
              const SizedBox(width: 14),
              const Icon(Icons.search, color: K.dim),
              const SizedBox(width: 10),
              Text(T.of('search_hint'), style: const TextStyle(color: K.dim, fontSize: 16)),
            ]),
          ),
        ),
      );
}

class _Banners extends StatefulWidget {
  final List<PromoBanner> items;
  const _Banners(this.items);
  @override
  State<_Banners> createState() => _BannersState();
}

class _BannersState extends State<_Banners> {
  final pc = PageController(viewportFraction: .92);
  Timer? t;
  int i = 0;

  @override
  void initState() {
    super.initState();
    if (widget.items.length > 1) {
      t = Timer.periodic(const Duration(seconds: 5), (_) {
        if (!pc.hasClients) return;
        pc.animateToPage((i + 1) % widget.items.length, duration: const Duration(milliseconds: 450), curve: Curves.easeOut);
      });
    }
  }

  @override
  void dispose() {
    t?.cancel();
    pc.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    if (widget.items.isEmpty) return const SizedBox(height: 8);
    return Column(children: [
      const SizedBox(height: 14),
      SizedBox(
        height: 160,
        child: PageView.builder(
          controller: pc,
          itemCount: widget.items.length,
          onPageChanged: (v) => setState(() => i = v),
          itemBuilder: (_, k) => Padding(padding: const EdgeInsets.symmetric(horizontal: 5), child: _BannerTile(widget.items[k])),
        ),
      ),
      const SizedBox(height: 8),
      Row(
        mainAxisAlignment: MainAxisAlignment.center,
        children: List.generate(
            widget.items.length,
            (k) => AnimatedContainer(
                  duration: const Duration(milliseconds: 250),
                  margin: const EdgeInsets.symmetric(horizontal: 3),
                  width: k == i ? 18 : 7,
                  height: 7,
                  decoration: BoxDecoration(color: k == i ? K.red : K.line, borderRadius: BorderRadius.circular(4)),
                )),
      ),
    ]);
  }
}

class _BannerTile extends StatelessWidget {
  final PromoBanner b;
  final bool compact;
  const _BannerTile(this.b, {this.compact = false});

  static const _palettes = [
    [K.red, Color(0xFFF05A3F)],
    [Color(0xFF2B2829), Color(0xFF56565F)],
    [Color(0xFF25702C), Color(0xFF4CAF50)],
  ];

  @override
  Widget build(BuildContext context) {
    final pal = _palettes[b.id % _palettes.length];
    final url = Api.imageUrl(b.image);
    final fallback = DecoratedBox(
      decoration: BoxDecoration(gradient: LinearGradient(colors: pal, begin: Alignment.topLeft, end: Alignment.bottomRight)),
      child: Stack(children: [
        Positioned(right: -20, bottom: -30, child: Icon(b.placement == 'home_middle' ? Icons.local_shipping : Icons.local_offer, size: 170, color: Colors.white.withValues(alpha: .13))),
        Positioned(right: 18, top: 18, child: Container(width: 54, height: 54, decoration: const ShapeDecoration(color: K.yellow, shape: TicketBorder()), child: const Icon(Icons.percent, color: K.ink))),
      ]),
    );
    return ClipRRect(
      borderRadius: BorderRadius.circular(16),
      child: Material(
        child: InkWell(
          onTap: () => _open(context),
          child: Stack(fit: StackFit.expand, children: [
            fallback,
            if (url != null) Image.network(url, fit: BoxFit.cover, errorBuilder: (_, _, _) => const SizedBox()),
            Padding(
              padding: const EdgeInsets.fromLTRB(18, 16, 90, 16),
              child: Column(crossAxisAlignment: CrossAxisAlignment.start, mainAxisAlignment: MainAxisAlignment.end, children: [
                Text(b.title.t, style: TextStyle(color: Colors.white, fontSize: compact ? 18 : 24, fontWeight: FontWeight.w800, height: 1.1)),
                if (b.subtitle != null && !b.subtitle!.isEmpty) ...[const SizedBox(height: 4), Text(b.subtitle!.t, style: const TextStyle(color: Colors.white70))],
              ]),
            ),
          ]),
        ),
      ),
    );
  }

  void _open(BuildContext context) {
    final link = b.link;
    if (link == null || link.isEmpty) return;
    final uri = Uri.tryParse(link);
    if (uri == null) return;
    final q = uri.queryParameters;
    final query = ProductQuery(
      onSale: q['onSale'] == 'true' ? true : null,
      isNew: q['isNew'] == 'true' ? true : null,
      promoType: q['promoType'],
      categoryId: int.tryParse(q['categoryId'] ?? ''),
      search: q['search'],
    );
    Navigator.of(context).push(MaterialPageRoute(builder: (_) => ProductListScreen(title: b.title.t, query: query)));
  }
}

class _PromoChips extends StatelessWidget {
  static const types = ['yanada_arzon', 'super_narx', 'one_plus_one', 'narxiga_javob', 'kassada_arzon'];
  @override
  Widget build(BuildContext context) => SizedBox(
        height: 54,
        child: ListView.separated(
          padding: const EdgeInsets.fromLTRB(16, 14, 16, 0),
          scrollDirection: Axis.horizontal,
          itemCount: types.length,
          separatorBuilder: (_, _) => const SizedBox(width: 8),
          itemBuilder: (_, i) {
            final t = types[i];
            final txt = T.of('promo_$t');
            return ActionChip(
              avatar: Icon(t == 'one_plus_one' ? Icons.exposure_plus_1 : Icons.local_offer, size: 16, color: K.red),
              label: Text(txt),
              shape: const TicketBorder(notch: 6, side: BorderSide(color: K.line)),
              backgroundColor: t == 'super_narx' ? K.yellow : K.paper,
              onPressed: () => HomeScreen._list(context, txt, ProductQuery(promoType: t)),
            );
          },
        ),
      );
}

class _WalkCard extends StatelessWidget {
  @override
  Widget build(BuildContext context) {
    final st = context.read<AppState>();
    return Padding(
      padding: const EdgeInsets.fromLTRB(16, 16, 16, 0),
      child: Material(
        color: K.rail,
        borderRadius: BorderRadius.circular(16),
        clipBehavior: Clip.antiAlias,
        child: InkWell(
          onTap: () => st.tab.value = 2,
          child: Stack(children: [
            Positioned(right: -10, bottom: -18, child: Icon(Icons.view_in_ar, size: 130, color: Colors.white.withValues(alpha: .08))),
            Padding(
              padding: const EdgeInsets.all(16),
              child: Row(children: [
                Container(
                  width: 52,
                  height: 52,
                  decoration: BoxDecoration(color: K.yellow, borderRadius: BorderRadius.circular(12)),
                  child: const Icon(Icons.storefront, color: K.ink, size: 30),
                ),
                const SizedBox(width: 14),
                Expanded(
                  child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                    Text(T.of('walk_title'), style: const TextStyle(color: K.onRail, fontSize: 17, fontWeight: FontWeight.w800)),
                    const SizedBox(height: 3),
                    Text(T.of('walk_sub'), style: TextStyle(color: K.onRail.withValues(alpha: .75), fontSize: 13)),
                  ]),
                ),
                const Icon(Icons.chevron_right, color: K.onRail),
              ]),
            ),
          ]),
        ),
      ),
    );
  }
}

class _BonusStrip extends StatelessWidget {
  const _BonusStrip();
  @override
  Widget build(BuildContext context) {
    final u = context.select<AppState, int?>((s) => s.user?.bonusBalance);
    if (u == null) return const SizedBox();
    return Padding(
      padding: const EdgeInsets.fromLTRB(16, 12, 16, 0),
      child: Material(
        color: K.yellow,
        shape: const TicketBorder(notch: 9),
        child: InkWell(
          customBorder: const TicketBorder(notch: 9),
          onTap: () => Navigator.of(context).push(MaterialPageRoute(builder: (_) => const BonusScreen())),
          child: Padding(
            padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 14),
            child: Row(children: [
              const Icon(Icons.card_giftcard, color: K.ink),
              const SizedBox(width: 10),
              Text(T.of('bonus_card'), style: const TextStyle(fontWeight: FontWeight.w800, fontSize: 16)),
              const Spacer(),
              Text(T.money(u), style: const TextStyle(fontWeight: FontWeight.w800, fontSize: 18, fontStyle: FontStyle.italic)),
              const Icon(Icons.chevron_right),
            ]),
          ),
        ),
      ),
    );
  }
}

class _CategoryRow extends StatelessWidget {
  final List<Category> cats;
  const _CategoryRow(this.cats);
  @override
  Widget build(BuildContext context) => SizedBox(
        height: 112,
        child: ListView.separated(
          padding: const EdgeInsets.symmetric(horizontal: 16),
          scrollDirection: Axis.horizontal,
          itemCount: cats.length,
          separatorBuilder: (_, _) => const SizedBox(width: 12),
          itemBuilder: (_, i) {
            final c = cats[i];
            final col = K.hex(c.color, K.red);
            return InkWell(
              borderRadius: BorderRadius.circular(12),
              onTap: () => openCategory(context, c),
              child: SizedBox(
                width: 76,
                child: Column(children: [
                  Container(
                    width: 66,
                    height: 66,
                    decoration: BoxDecoration(color: col.withValues(alpha: .15), borderRadius: BorderRadius.circular(18), border: Border.all(color: col.withValues(alpha: .35))),
                    child: Icon(K.icon(c.icon), color: col, size: 32),
                  ),
                  const SizedBox(height: 6),
                  Text(c.name.t, maxLines: 2, textAlign: TextAlign.center, overflow: TextOverflow.ellipsis, style: const TextStyle(fontSize: 12, height: 1.1, fontWeight: FontWeight.w500)),
                ]),
              ),
            );
          },
        ),
      );
}
