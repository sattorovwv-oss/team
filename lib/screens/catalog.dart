import 'dart:async';

import 'package:flutter/material.dart';
import 'package:provider/provider.dart';

import '../i18n.dart';
import '../models.dart';
import '../state.dart';
import '../theme.dart';
import '../widgets.dart';

void openCategory(BuildContext context, Category c) => Navigator.of(context).push(MaterialPageRoute(
    builder: (_) => ProductListScreen(title: c.name.t, query: ProductQuery(categoryId: c.id), subcategories: c.children, parent: c)));

class CatalogScreen extends StatelessWidget {
  const CatalogScreen({super.key});

  @override
  Widget build(BuildContext context) {
    final st = context.read<AppState>();
    return Scaffold(
      appBar: AppBar(
        title: Text(T.of('nav_catalog')),
        actions: [
          IconButton(
            icon: const Icon(Icons.search),
            onPressed: () => Navigator.of(context)
                .push(MaterialPageRoute(builder: (_) => ProductListScreen(title: T.of('search_hint'), query: const ProductQuery(), searchMode: true))),
          ),
        ],
      ),
      body: Async<List<Category>>(
        load: () => st.loadCategories(),
        builder: (context, cats, reload) => RefreshIndicator(
          onRefresh: () async {
            await st.loadCategories(force: true);
            await reload();
          },
          child: GridView.builder(
            padding: const EdgeInsets.all(16),
            gridDelegate: const SliverGridDelegateWithMaxCrossAxisExtent(maxCrossAxisExtent: 200, mainAxisExtent: 128, crossAxisSpacing: 10, mainAxisSpacing: 10),
            itemCount: cats.length + 1,
            itemBuilder: (_, i) {
              if (i == 0) {
                return _CatTile(
                  name: T.of('all'),
                  count: null,
                  color: K.red,
                  icon: Icons.apps,
                  onTap: () => Navigator.of(context).push(MaterialPageRoute(builder: (_) => ProductListScreen(title: T.of('all'), query: const ProductQuery()))),
                );
              }
              final c = cats[i - 1];
              return _CatTile(name: c.name.t, count: c.totalCount, color: K.hex(c.color, K.red), icon: K.icon(c.icon), onTap: () => openCategory(context, c));
            },
          ),
        ),
      ),
    );
  }
}

class _CatTile extends StatelessWidget {
  final String name;
  final int? count;
  final Color color;
  final IconData icon;
  final VoidCallback onTap;
  const _CatTile({required this.name, required this.count, required this.color, required this.icon, required this.onTap});

  @override
  Widget build(BuildContext context) => Material(
        color: color.withValues(alpha: .12),
        borderRadius: BorderRadius.circular(16),
        clipBehavior: Clip.antiAlias,
        child: InkWell(
          onTap: onTap,
          child: Stack(children: [
            Positioned(right: -14, bottom: -14, child: Icon(icon, size: 86, color: color.withValues(alpha: .35))),
            Padding(
              padding: const EdgeInsets.all(12),
              child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                Text(name, maxLines: 3, overflow: TextOverflow.ellipsis, style: const TextStyle(fontWeight: FontWeight.w700, fontSize: 15, height: 1.15)),
                const Spacer(),
                if (count != null && count! > 0) Text(T.fmt('products_n', {'n': count!}), style: const TextStyle(color: K.dim, fontSize: 12)),
              ]),
            ),
          ]),
        ),
      );
}

// ------------------------------------------------------------------ query

class ProductQuery {
  final String? search, promoType, sortBy, order, unit;
  final int? categoryId, sectionId, minPrice, maxPrice;
  final bool? onSale, isNew, inStock;
  final List<int> brandIds;
  const ProductQuery({
    this.search,
    this.promoType,
    this.sortBy,
    this.order,
    this.unit,
    this.categoryId,
    this.sectionId,
    this.minPrice,
    this.maxPrice,
    this.onSale,
    this.isNew,
    this.inStock,
    this.brandIds = const [],
  });

  ProductQuery copy({
    String? search,
    Object? promoType = _keep,
    Object? sortBy = _keep,
    Object? order = _keep,
    Object? categoryId = _keep,
    Object? minPrice = _keep,
    Object? maxPrice = _keep,
    Object? onSale = _keep,
    Object? inStock = _keep,
    List<int>? brandIds,
  }) =>
      ProductQuery(
        search: search ?? this.search,
        promoType: promoType == _keep ? this.promoType : promoType as String?,
        sortBy: sortBy == _keep ? this.sortBy : sortBy as String?,
        order: order == _keep ? this.order : order as String?,
        unit: unit,
        categoryId: categoryId == _keep ? this.categoryId : categoryId as int?,
        sectionId: sectionId,
        minPrice: minPrice == _keep ? this.minPrice : minPrice as int?,
        maxPrice: maxPrice == _keep ? this.maxPrice : maxPrice as int?,
        onSale: onSale == _keep ? this.onSale : onSale as bool?,
        isNew: isNew,
        inStock: inStock == _keep ? this.inStock : inStock as bool?,
        brandIds: brandIds ?? this.brandIds,
      );

  int get filterCount => [promoType, minPrice, maxPrice, onSale, inStock].where((e) => e != null).length + (brandIds.isEmpty ? 0 : 1);
}

const _keep = Object();

const _sorts = <String, (String?, String?)>{
  'sort_default': (null, null),
  'sort_price_asc': ('price', 'ASC'),
  'sort_price_desc': ('price', 'DESC'),
  'sort_rating': ('rating', 'DESC'),
  'sort_new': ('createdAt', 'DESC'),
  'sort_name': ('name', 'ASC'),
};

// ------------------------------------------------------------------ list screen

class ProductListScreen extends StatefulWidget {
  final String title;
  final ProductQuery query;
  final bool searchMode;
  final List<Category> subcategories;
  final Category? parent;
  const ProductListScreen({super.key, required this.title, required this.query, this.searchMode = false, this.subcategories = const [], this.parent});

  @override
  State<ProductListScreen> createState() => _ProductListScreenState();
}

class _ProductListScreenState extends State<ProductListScreen> {
  late ProductQuery q = widget.query;
  final items = <Product>[];
  int page = 0;
  int total = 0;
  bool hasMore = true, loading = false;
  Object? error;
  final sc = ScrollController();
  final searchCtl = TextEditingController();
  Timer? debounce;
  int _gen = 0;

  @override
  void initState() {
    super.initState();
    searchCtl.text = q.search ?? '';
    sc.addListener(() {
      if (sc.position.pixels > sc.position.maxScrollExtent - 600) _more();
    });
    _reset();
  }

  @override
  void dispose() {
    sc.dispose();
    searchCtl.dispose();
    debounce?.cancel();
    super.dispose();
  }

  void _reset() {
    _gen++;
    items.clear();
    page = 0;
    hasMore = true;
    error = null;
    loading = false;
    _more();
  }

  Future<void> _more() async {
    if (loading || !hasMore) return;
    final gen = _gen;
    setState(() => loading = true);
    try {
      final r = await context.read<AppState>().api.products(
            page: page + 1,
            limit: 20,
            search: q.search,
            categoryId: q.categoryId,
            brandIds: q.brandIds,
            minPrice: q.minPrice,
            maxPrice: q.maxPrice,
            promoType: q.promoType,
            sectionId: q.sectionId,
            onSale: q.onSale,
            isNew: q.isNew,
            inStock: q.inStock,
            sortBy: q.sortBy,
            order: q.order,
            unit: q.unit,
          );
      if (gen != _gen || !mounted) return;
      setState(() {
        items.addAll(r.items);
        page = r.page;
        total = r.total;
        hasMore = r.hasMore;
        loading = false;
      });
    } catch (e) {
      if (gen != _gen || !mounted) return;
      setState(() {
        error = e;
        loading = false;
      });
    }
  }

  void _apply(ProductQuery nq) {
    setState(() => q = nq);
    _reset();
  }

  void _onSearch(String s) {
    debounce?.cancel();
    debounce = Timer(const Duration(milliseconds: 350), () => _apply(q.copy(search: s.trim())));
  }

  @override
  Widget build(BuildContext context) {
    final sortKey = _sorts.entries.firstWhere((e) => e.value.$1 == q.sortBy && e.value.$2 == q.order, orElse: () => _sorts.entries.first).key;
    return Scaffold(
      appBar: AppBar(
        title: widget.searchMode
            ? TextField(
                controller: searchCtl,
                autofocus: true,
                onChanged: _onSearch,
                textInputAction: TextInputAction.search,
                style: const TextStyle(color: Colors.white, fontSize: 18),
                cursorColor: Colors.white,
                decoration: InputDecoration(
                  hintText: T.of('search_hint'),
                  hintStyle: const TextStyle(color: Colors.white70),
                  filled: false,
                  border: InputBorder.none,
                  enabledBorder: InputBorder.none,
                  focusedBorder: InputBorder.none,
                ),
              )
            : Text(widget.title),
        actions: [
          if (widget.searchMode && searchCtl.text.isNotEmpty)
            IconButton(
                icon: const Icon(Icons.close),
                onPressed: () {
                  searchCtl.clear();
                  _apply(q.copy(search: ''));
                }),
        ],
      ),
      body: Column(children: [
        if (widget.subcategories.isNotEmpty)
          SizedBox(
            height: 52,
            child: ListView(
              scrollDirection: Axis.horizontal,
              padding: const EdgeInsets.fromLTRB(12, 10, 12, 0),
              children: [
                _chip(T.of('all'), q.categoryId == widget.parent?.id, () => _apply(q.copy(categoryId: widget.parent?.id))),
                for (final c in widget.subcategories) _chip(c.name.t, q.categoryId == c.id, () => _apply(q.copy(categoryId: c.id))),
              ],
            ),
          ),
        Padding(
          padding: const EdgeInsets.fromLTRB(16, 8, 8, 0),
          child: Row(children: [
            Expanded(child: Text(T.fmt('products_n', {'n': total}), style: const TextStyle(color: K.dim, fontWeight: FontWeight.w600))),
            PopupMenuButton<String>(
              initialValue: sortKey,
              onSelected: (k) => _apply(q.copy(sortBy: _sorts[k]!.$1, order: _sorts[k]!.$2)),
              itemBuilder: (_) => [for (final k in _sorts.keys) PopupMenuItem(value: k, child: Text(T.of(k)))],
              child: Padding(
                padding: const EdgeInsets.all(8),
                child: Row(children: [const Icon(Icons.sort, size: 20), const SizedBox(width: 4), Text(T.of(sortKey), style: const TextStyle(fontWeight: FontWeight.w600))]),
              ),
            ),
            TextButton.icon(
              onPressed: _filters,
              icon: Badge(isLabelVisible: q.filterCount > 0, label: Text('${q.filterCount}'), child: const Icon(Icons.tune, size: 20)),
              label: Text(T.of('filters')),
              style: TextButton.styleFrom(foregroundColor: K.ink),
            ),
          ]),
        ),
        Expanded(child: _body()),
      ]),
    );
  }

  Widget _chip(String t, bool sel, VoidCallback f) => Padding(
        padding: const EdgeInsets.only(right: 8),
        child: ChoiceChip(label: Text(t), selected: sel, onSelected: (_) => f(), showCheckmark: false),
      );

  Widget _body() {
    if (items.isEmpty) {
      if (error != null) return ErrorView(error!, _reset);
      if (loading || hasMore) return const Loading();
      return EmptyView(icon: Icons.search_off, title: T.of('empty'));
    }
    return RefreshIndicator(
      onRefresh: () async => _reset(),
      child: CustomScrollView(controller: sc, slivers: [
        SliverPadding(
          padding: const EdgeInsets.fromLTRB(12, 8, 12, 12),
          sliver: SliverGrid(
            gridDelegate: productGrid(context),
            delegate: SliverChildBuilderDelegate((_, i) => ProductCard(items[i]), childCount: items.length),
          ),
        ),
        SliverToBoxAdapter(
          child: error != null
              ? Center(child: TextButton(onPressed: _more, child: Text(T.of('retry'))))
              : (hasMore ? const Loading() : const SizedBox(height: 24)),
        ),
      ]),
    );
  }

  Future<void> _filters() async {
    final r = await showModalBottomSheet<ProductQuery>(
      context: context,
      isScrollControlled: true,
      backgroundColor: K.paper,
      showDragHandle: true,
      builder: (_) => _FilterSheet(q),
    );
    if (r != null) _apply(r);
  }
}

class _FilterSheet extends StatefulWidget {
  final ProductQuery q;
  const _FilterSheet(this.q);
  @override
  State<_FilterSheet> createState() => _FilterSheetState();
}

class _FilterSheetState extends State<_FilterSheet> {
  late String? promo = widget.q.promoType;
  late bool onSale = widget.q.onSale ?? false;
  late bool inStock = widget.q.inStock ?? false;
  late final minC = TextEditingController(text: widget.q.minPrice?.toString() ?? '');
  late final maxC = TextEditingController(text: widget.q.maxPrice?.toString() ?? '');
  late final Set<int> brands = {...widget.q.brandIds};
  List<Brand>? allBrands;

  @override
  void initState() {
    super.initState();
    context.read<AppState>().api.brands().then((b) {
      if (mounted) setState(() => allBrands = b.items);
    }).catchError((_) {});
  }

  @override
  Widget build(BuildContext context) {
    const promos = ['yanada_arzon', 'super_narx', 'one_plus_one', 'narxiga_javob', 'kassada_arzon'];
    return Padding(
      padding: EdgeInsets.only(bottom: MediaQuery.of(context).viewInsets.bottom),
      child: SafeArea(
        child: SingleChildScrollView(
          padding: const EdgeInsets.fromLTRB(16, 0, 16, 16),
          child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
            Text(T.of('filters'), style: const TextStyle(fontSize: 22, fontWeight: FontWeight.w800)),
            SwitchListTile(contentPadding: EdgeInsets.zero, value: onSale, onChanged: (v) => setState(() => onSale = v), title: Text(T.of('on_sale'))),
            SwitchListTile(contentPadding: EdgeInsets.zero, value: inStock, onChanged: (v) => setState(() => inStock = v), title: Text(T.of('only_in_stock'))),
            const SizedBox(height: 8),
            Row(children: [
              Expanded(child: TextField(controller: minC, keyboardType: TextInputType.number, decoration: InputDecoration(labelText: T.of('price_from')))),
              const SizedBox(width: 10),
              Expanded(child: TextField(controller: maxC, keyboardType: TextInputType.number, decoration: InputDecoration(labelText: T.of('price_to')))),
            ]),
            const SizedBox(height: 16),
            Wrap(spacing: 8, runSpacing: 8, children: [
              for (final p in promos)
                ChoiceChip(label: Text(T.of('promo_$p')), selected: promo == p, onSelected: (s) => setState(() => promo = s ? p : null)),
            ]),
            if (allBrands != null && allBrands!.isNotEmpty) ...[
              const SizedBox(height: 16),
              Text(T.of('brands'), style: const TextStyle(fontWeight: FontWeight.w700, fontSize: 16)),
              const SizedBox(height: 8),
              Wrap(spacing: 8, runSpacing: 8, children: [
                for (final b in allBrands!)
                  FilterChip(
                    label: Text(b.name),
                    selected: brands.contains(b.id),
                    onSelected: (s) => setState(() => s ? brands.add(b.id) : brands.remove(b.id)),
                  ),
              ]),
            ],
            const SizedBox(height: 20),
            Row(children: [
              Expanded(
                child: OutlinedButton(
                  onPressed: () => Navigator.pop(context, widget.q.copy(promoType: null, minPrice: null, maxPrice: null, onSale: null, inStock: null, brandIds: const [])),
                  child: Text(T.of('reset')),
                ),
              ),
              const SizedBox(width: 10),
              Expanded(
                child: FilledButton(
                  onPressed: () => Navigator.pop(
                      context,
                      widget.q.copy(
                        promoType: promo,
                        onSale: onSale ? true : null,
                        inStock: inStock ? true : null,
                        minPrice: int.tryParse(minC.text.replaceAll(' ', '')),
                        maxPrice: int.tryParse(maxC.text.replaceAll(' ', '')),
                        brandIds: brands.toList(),
                      )),
                  child: Text(T.of('apply')),
                ),
              ),
            ]),
          ]),
        ),
      ),
    );
  }
}
