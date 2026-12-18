import 'package:flutter/material.dart';
import 'package:provider/provider.dart';

import '../i18n.dart';
import '../models.dart';
import '../state.dart';
import '../theme.dart';
import '../widgets.dart';
import 'auth.dart';
import 'kassa.dart';
import 'order_checkout.dart';

class CartScreen extends StatefulWidget {
  final bool standalone;
  const CartScreen({super.key, this.standalone = false});
  @override
  State<CartScreen> createState() => _CartScreenState();
}

class _CartScreenState extends State<CartScreen> {
  final busy = <int>{};

  @override
  void initState() {
    super.initState();
    final st = context.read<AppState>();
    if (st.loggedIn) st.refreshCart().catchError((_) {});
  }

  Future<void> _do(int id, Future<void> Function() f) async {
    setState(() => busy.add(id));
    try {
      await f();
    } catch (e) {
      if (mounted) showErr(context, e);
    } finally {
      if (mounted) setState(() => busy.remove(id));
    }
  }

  @override
  Widget build(BuildContext context) {
    final st = context.watch<AppState>();
    final cart = st.cart;
    return Scaffold(
      appBar: AppBar(
        title: Text(T.of('nav_cart')),
        automaticallyImplyLeading: widget.standalone,
        actions: [
          if (cart.items.isNotEmpty)
            IconButton(
              tooltip: T.of('clear_cart'),
              icon: const Icon(Icons.delete_sweep_outlined),
              onPressed: () async {
                final ok = await showDialog<bool>(
                  context: context,
                  builder: (c) => AlertDialog(
                    title: Text(T.of('clear_cart')),
                    content: Text(T.of('clear_cart_q')),
                    actions: [
                      TextButton(onPressed: () => Navigator.pop(c, false), child: Text(T.of('cancel'))),
                      FilledButton(onPressed: () => Navigator.pop(c, true), child: Text(T.of('delete'))),
                    ],
                  ),
                );
                if (ok == true) _do(-1, st.clearCart);
              },
            ),
        ],
      ),
      body: !st.loggedIn
          ? EmptyView(
              icon: Icons.lock_outline,
              title: T.of('login_needed'),
              subtitle: T.of('signup_gift'),
              action: FilledButton(
                onPressed: () => Navigator.of(context).push(MaterialPageRoute(builder: (_) => const AuthScreen())),
                child: Text(T.of('login')),
              ),
            )
          : cart.items.isEmpty
              ? RefreshIndicator(
                  onRefresh: st.refreshCart,
                  child: ListView(children: [
                    const SizedBox(height: 80),
                    EmptyView(
                      icon: Icons.shopping_cart_outlined,
                      title: T.of('cart_empty'),
                      subtitle: T.of('cart_empty_sub'),
                      action: FilledButton(
                        onPressed: () {
                          if (widget.standalone) Navigator.of(context).popUntil((r) => r.isFirst);
                          st.tab.value = 1;
                        },
                        child: Text(T.of('go_catalog')),
                      ),
                    ),
                  ]),
                )
              : RefreshIndicator(
                  onRefresh: st.refreshCart,
                  child: ListView(padding: const EdgeInsets.fromLTRB(12, 12, 12, 24), children: [
                    for (final l in cart.items) ...[_line(st, l), const SizedBox(height: 8)],
                    const SizedBox(height: 8),
                    _summary(cart.summary),
                  ]),
                ),
      bottomNavigationBar: (st.loggedIn && cart.items.isNotEmpty)
          ? SafeArea(
              child: Container(
                padding: const EdgeInsets.fromLTRB(12, 10, 12, 10),
                decoration: const BoxDecoration(color: K.paper, border: Border(top: BorderSide(color: K.line))),
                child: Row(children: [
                  Expanded(
                    child: OutlinedButton.icon(
                      onPressed: () => Navigator.of(context).push(MaterialPageRoute(builder: (_) => const KassaScreen())),
                      icon: const Icon(Icons.point_of_sale, color: K.red),
                      label: FittedBox(child: Text(T.of('pay_at_till'))),
                    ),
                  ),
                  const SizedBox(width: 10),
                  Expanded(
                    child: FilledButton.icon(
                      onPressed: () => Navigator.of(context).push(MaterialPageRoute(builder: (_) => const OrderCheckoutScreen())),
                      icon: const Icon(Icons.local_shipping_outlined),
                      label: FittedBox(child: Text(T.of('order_delivery'))),
                    ),
                  ),
                ]),
              ),
            )
          : null,
    );
  }

  Widget _line(AppState st, CartLine l) {
    final p = l.product;
    final b = busy.contains(l.productId);
    return Dismissible(
      key: ValueKey('cl${l.productId}'),
      direction: DismissDirection.endToStart,
      background: Container(
        alignment: Alignment.centerRight,
        padding: const EdgeInsets.only(right: 20),
        decoration: BoxDecoration(color: K.red, borderRadius: BorderRadius.circular(14)),
        child: const Icon(Icons.delete_outline, color: Colors.white),
      ),
      onDismissed: (_) => _do(l.productId, () => st.removeFromCart(l.productId)),
      child: Card(
        child: InkWell(
          borderRadius: BorderRadius.circular(14),
          onTap: () => openProduct(context, p),
          child: Padding(
            padding: const EdgeInsets.all(10),
            child: Row(crossAxisAlignment: CrossAxisAlignment.start, children: [
              SizedBox(width: 76, height: 76, child: ProductImage(product: p, iconSize: 30)),
              const SizedBox(width: 10),
              Expanded(
                child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                  Text(p.name.t, maxLines: 2, overflow: TextOverflow.ellipsis, style: const TextStyle(fontWeight: FontWeight.w600)),
                  const SizedBox(height: 2),
                  Text('${T.money(p.price)}${p.unit != 'piece' ? ' / ${T.unitLabel(p.unit)}' : ''}', style: const TextStyle(color: K.dim, fontSize: 13)),
                  if (p.hasPromo) Padding(padding: const EdgeInsets.only(top: 4), child: PromoBadge.of(p)),
                  if (!l.available) Text(T.of('unavailable'), style: const TextStyle(color: K.red, fontWeight: FontWeight.w600)),
                  const SizedBox(height: 8),
                  Row(children: [
                    SizedBox(
                      width: 140,
                      child: QtyStepper(
                        qty: l.quantity,
                        unit: p.unit,
                        dense: true,
                        busy: b,
                        onMinus: () => _do(l.productId, () => st.setQty(p, _r(l.quantity - p.step))),
                        onPlus: () => _do(l.productId, () => st.setQty(p, _r(l.quantity + p.step))),
                      ),
                    ),
                    const Spacer(),
                    Column(crossAxisAlignment: CrossAxisAlignment.end, children: [
                      Text(T.money(l.lineTotal), style: const TextStyle(fontWeight: FontWeight.w800, fontSize: 16)),
                      if (l.savings > 0) Text('−${T.money(l.savings)}', style: const TextStyle(color: K.green, fontSize: 12, fontWeight: FontWeight.w600)),
                      if (l.freeUnits > 0) Text(T.fmt('free_n', {'n': T.qty(l.freeUnits, p.unit)}), style: const TextStyle(color: K.red, fontSize: 12, fontWeight: FontWeight.w600)),
                    ]),
                  ]),
                ]),
              ),
            ]),
          ),
        ),
      ),
    );
  }

  double _r(double v) => (v * 1000).roundToDouble() / 1000;

  Widget _summary(CartSummary s) {
    final left = s.freeDeliveryFrom - s.subtotal;
    return Container(
      padding: const EdgeInsets.all(16),
      decoration: const ShapeDecoration(color: K.paper, shape: TicketBorder(notch: 10, side: BorderSide(color: K.line))),
      child: Column(children: [
        if (s.freeDeliveryFrom > 0) ...[
          Row(children: [
            const Icon(Icons.local_shipping_outlined, color: K.green, size: 20),
            const SizedBox(width: 8),
            Expanded(
                child: Text(left > 0 ? T.fmt('free_delivery_from', {'s': T.money(s.freeDeliveryFrom)}) : T.of('free'),
                    style: const TextStyle(fontWeight: FontWeight.w600, fontSize: 13))),
          ]),
          const SizedBox(height: 8),
          ClipRRect(
            borderRadius: BorderRadius.circular(6),
            child: LinearProgressIndicator(value: (s.subtotal / s.freeDeliveryFrom).clamp(0, 1).toDouble(), minHeight: 8, color: K.green, backgroundColor: K.cream),
          ),
          const SizedBox(height: 12),
        ],
        KvRow(T.fmt('positions', {'n': s.positions}), T.money(s.subtotal + s.savings)),
        if (s.savings > 0) KvRow(T.of('savings'), '−${T.money(s.savings)}', color: K.green),
        KvRow(T.of('delivery_fee'), s.deliveryFee == 0 ? T.of('free') : T.money(s.deliveryFee)),
        const Divider(height: 18),
        KvRow(T.of('total'), T.money(s.total), bold: true),
      ]),
    );
  }
}
