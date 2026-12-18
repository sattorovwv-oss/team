import 'package:flutter/material.dart';
import 'package:provider/provider.dart';

import '../i18n.dart';
import '../models.dart';
import '../state.dart';
import '../theme.dart';
import '../widgets.dart';

String _date(DateTime d) {
  String two(int v) => v.toString().padLeft(2, '0');
  return '${two(d.day)}.${two(d.month)}.${d.year} ${two(d.hour)}:${two(d.minute)}';
}

Color statusColor(String s) => switch (s) {
      'completed' => K.green,
      'cancelled' => K.dim,
      'new' => K.red,
      _ => const Color(0xFFE08A00),
    };

class StatusChip extends StatelessWidget {
  final String status;
  const StatusChip(this.status, {super.key});
  @override
  Widget build(BuildContext context) => Container(
        padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 3),
        decoration: BoxDecoration(color: statusColor(status).withValues(alpha: .14), borderRadius: BorderRadius.circular(8)),
        child: Text(T.of('status_$status'), style: TextStyle(color: statusColor(status), fontWeight: FontWeight.w700, fontSize: 12)),
      );
}

class OrdersScreen extends StatefulWidget {
  const OrdersScreen({super.key});
  @override
  State<OrdersScreen> createState() => _OrdersScreenState();
}

class _OrdersScreenState extends State<OrdersScreen> {
  final items = <Order>[];
  int page = 0;
  bool hasMore = true, loading = false;
  Object? error;

  @override
  void initState() {
    super.initState();
    _more();
  }

  Future<void> _more() async {
    if (loading || !hasMore) return;
    setState(() => loading = true);
    try {
      final r = await context.read<AppState>().api.myOrders(page: page + 1);
      if (!mounted) return;
      setState(() {
        items.addAll(r.items);
        page = r.page;
        hasMore = r.hasMore;
        error = null;
      });
    } catch (e) {
      if (mounted) setState(() => error = e);
    } finally {
      if (mounted) setState(() => loading = false);
    }
  }

  Future<void> _refresh() async {
    items.clear();
    page = 0;
    hasMore = true;
    await _more();
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(title: Text(T.of('my_orders'))),
      body: items.isEmpty
          ? (error != null
              ? ErrorView(error!, _refresh)
              : loading
                  ? const Loading()
                  : EmptyView(icon: Icons.receipt_long_outlined, title: T.of('no_orders')))
          : RefreshIndicator(
              onRefresh: _refresh,
              child: NotificationListener<ScrollNotification>(
                onNotification: (n) {
                  if (n.metrics.pixels > n.metrics.maxScrollExtent - 300) _more();
                  return false;
                },
                child: ListView.separated(
                  padding: const EdgeInsets.all(12),
                  itemCount: items.length + (hasMore ? 1 : 0),
                  separatorBuilder: (_, _) => const SizedBox(height: 8),
                  itemBuilder: (_, i) {
                    if (i == items.length) return const Loading();
                    final o = items[i];
                    return Card(
                      child: InkWell(
                        borderRadius: BorderRadius.circular(14),
                        onTap: () async {
                          await Navigator.of(context).push(MaterialPageRoute(builder: (_) => OrderDetailScreen(orderId: o.id)));
                          _refresh();
                        },
                        child: Padding(
                          padding: const EdgeInsets.all(14),
                          child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                            Row(children: [
                              Expanded(child: Text(T.fmt('order_number', {'n': o.number}), style: const TextStyle(fontWeight: FontWeight.w800, fontSize: 16))),
                              StatusChip(o.status),
                            ]),
                            const SizedBox(height: 4),
                            Text('${_date(o.createdAt)} · ${T.of(o.deliveryType == 'in_store' ? 'in_store' : o.deliveryType)}', style: const TextStyle(color: K.dim, fontSize: 13)),
                            const SizedBox(height: 8),
                            Row(children: [
                              Expanded(
                                child: Text(o.items.map((e) => e.name.t).join(', '), maxLines: 1, overflow: TextOverflow.ellipsis, style: const TextStyle(color: K.dim)),
                              ),
                              const SizedBox(width: 8),
                              Text(T.money(o.total), style: const TextStyle(fontWeight: FontWeight.w800)),
                            ]),
                          ]),
                        ),
                      ),
                    );
                  },
                ),
              ),
            ),
    );
  }
}

class OrderDetailScreen extends StatefulWidget {
  final int orderId;
  const OrderDetailScreen({super.key, required this.orderId});
  @override
  State<OrderDetailScreen> createState() => _OrderDetailScreenState();
}

class _OrderDetailScreenState extends State<OrderDetailScreen> {
  Key k = UniqueKey();

  static const _flow = ['new', 'confirmed', 'assembling', 'delivering', 'completed'];

  Future<void> _cancel(Order o) async {
    final c = TextEditingController();
    final ok = await showDialog<bool>(
      context: context,
      builder: (d) => AlertDialog(
        title: Text(T.of('cancel_order')),
        content: TextField(controller: c, decoration: InputDecoration(hintText: T.of('cancel_reason'))),
        actions: [
          TextButton(onPressed: () => Navigator.pop(d, false), child: Text(T.of('no'))),
          FilledButton(onPressed: () => Navigator.pop(d, true), child: Text(T.of('yes'))),
        ],
      ),
    );
    if (ok != true || !mounted) return;
    final st = context.read<AppState>();
    try {
      await st.api.cancelOrder(o.id, c.text.trim());
      st.refreshUser().catchError((_) {});
      setState(() => k = UniqueKey());
    } catch (e) {
      if (mounted) showErr(context, e);
    }
  }

  Future<void> _repeat(Order o) async {
    final st = context.read<AppState>();
    try {
      for (final it in o.items) {
        if (it.productId == null) continue;
        await st.api.addToCart(it.productId!, it.quantity);
      }
      await st.refreshCart();
      if (!mounted) return;
      toast(context, T.of('added'));
      Navigator.of(context).popUntil((r) => r.isFirst);
      st.tab.value = 3;
    } catch (e) {
      if (mounted) showErr(context, e);
    }
  }

  @override
  Widget build(BuildContext context) {
    final api = context.read<AppState>().api;
    return Scaffold(
      appBar: AppBar(title: Text(T.of('my_orders'))),
      body: Async<Order>(
        key: k,
        load: () => api.order(widget.orderId),
        builder: (context, o, reload) {
          final pickup = o.deliveryType == 'pickup';
          final flow = pickup ? ['new', 'confirmed', 'assembling', 'ready_for_pickup', 'completed'] : _flow;
          final idx = flow.indexOf(o.status);
          return RefreshIndicator(
            onRefresh: reload,
            child: ListView(padding: const EdgeInsets.all(16), children: [
              Row(children: [
                Expanded(child: Text(T.fmt('order_number', {'n': o.number}), style: const TextStyle(fontSize: 22, fontWeight: FontWeight.w800))),
                StatusChip(o.status),
              ]),
              Text(_date(o.createdAt), style: const TextStyle(color: K.dim)),
              const SizedBox(height: 16),
              if (o.status != 'cancelled' && o.deliveryType != 'in_store')
                Card(
                  child: Padding(
                    padding: const EdgeInsets.all(12),
                    child: Column(children: [
                      for (var i = 0; i < flow.length; i++)
                        Row(children: [
                          Icon(i <= idx ? Icons.check_circle : Icons.radio_button_unchecked, color: i <= idx ? K.green : K.line, size: 22),
                          const SizedBox(width: 10),
                          Padding(
                            padding: const EdgeInsets.symmetric(vertical: 5),
                            child: Text(T.of('status_${flow[i]}'), style: TextStyle(fontWeight: i == idx ? FontWeight.w800 : FontWeight.w500, color: i <= idx ? K.ink : K.dim)),
                          ),
                        ]),
                    ]),
                  ),
                ),
              if (o.status == 'cancelled' && (o.cancelReason ?? '').isNotEmpty)
                Text('${T.of('status_cancelled')}: ${o.cancelReason}', style: const TextStyle(color: K.red)),
              const SizedBox(height: 12),
              Card(
                child: Padding(
                  padding: const EdgeInsets.all(12),
                  child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                    KvRow(T.of(o.deliveryType == 'in_store' ? 'in_store' : o.deliveryType), ''),
                    if (o.address != null) Text([o.address!['city'], o.address!['street'], o.address!['apartment']].where((e) => e != null && '$e'.isNotEmpty).join(', ')),
                    if (o.store != null) Text('${o.store!['name']} — ${o.store!['address']}'),
                    const SizedBox(height: 6),
                    KvRow(T.of('payment'), '${T.of('pay_${o.paymentMethod}')} · ${T.of('pstatus_${o.paymentStatus}')}'),
                    if (o.contactPhone.isNotEmpty) KvRow(T.of('contact_phone'), o.contactPhone),
                    if ((o.comment ?? '').isNotEmpty) KvRow(T.of('comment'), o.comment!),
                  ]),
                ),
              ),
              const SizedBox(height: 12),
              Card(
                child: Column(children: [
                  for (final it in o.items)
                    ListTile(
                      leading: SizedBox(width: 44, height: 44, child: ProductImage(image: it.image, iconSize: 20, radius: 8)),
                      title: Text(it.name.t, maxLines: 2, overflow: TextOverflow.ellipsis),
                      subtitle: Text('${T.qty(it.quantity, it.unit)} × ${T.money(it.price)}${it.freeUnits > 0 ? ' · ${T.fmt('free_n', {'n': T.qty(it.freeUnits, it.unit)})}' : ''}'),
                      trailing: Text(T.money(it.total), style: const TextStyle(fontWeight: FontWeight.w700)),
                    ),
                ]),
              ),
              const SizedBox(height: 12),
              Container(
                padding: const EdgeInsets.all(16),
                decoration: const ShapeDecoration(color: K.paper, shape: TicketBorder(notch: 10, side: BorderSide(color: K.line))),
                child: Column(children: [
                  KvRow(T.of('subtotal'), T.money(o.subtotal)),
                  if (o.savings > 0) KvRow(T.of('savings'), '−${T.money(o.savings)}', color: K.green),
                  if (o.deliveryFee > 0) KvRow(T.of('delivery_fee'), T.money(o.deliveryFee)),
                  if (o.bonusUsed > 0) KvRow(T.of('bonus_used'), '−${T.money(o.bonusUsed)}'),
                  const Divider(),
                  KvRow(T.of('total'), T.money(o.total), bold: true),
                  if (o.bonusEarned > 0) KvRow(T.of('bonus_earned'), '+${T.number(o.bonusEarned)}', color: K.green),
                ]),
              ),
              const SizedBox(height: 16),
              OutlinedButton.icon(onPressed: () => _repeat(o), icon: const Icon(Icons.replay), label: Text(T.of('repeat_order'))),
              if (o.canCancel) ...[
                const SizedBox(height: 10),
                TextButton(onPressed: () => _cancel(o), style: TextButton.styleFrom(foregroundColor: K.red), child: Text(T.of('cancel_order'))),
              ],
            ]),
          );
        },
      ),
    );
  }
}
