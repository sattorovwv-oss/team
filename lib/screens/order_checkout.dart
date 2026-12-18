import 'package:flutter/material.dart';
import 'package:provider/provider.dart';

import '../i18n.dart';
import '../models.dart';
import '../state.dart';
import '../theme.dart';
import '../widgets.dart';
import 'addresses.dart';
import 'orders.dart';

class OrderCheckoutScreen extends StatefulWidget {
  const OrderCheckoutScreen({super.key});
  @override
  State<OrderCheckoutScreen> createState() => _OrderCheckoutScreenState();
}

class _OrderCheckoutScreenState extends State<OrderCheckoutScreen> {
  String type = 'delivery';
  String pay = 'cash';
  List<Address>? addresses;
  List<Store>? stores;
  int? addressId, storeId;
  double bonus = 0;
  late final phone = TextEditingController(text: context.read<AppState>().user?.phone ?? '');
  final comment = TextEditingController();
  bool busy = false;
  Object? error;

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    final api = context.read<AppState>().api;
    try {
      final r = await Future.wait([api.addresses(), api.stores()]);
      if (!mounted) return;
      setState(() {
        addresses = r[0] as List<Address>;
        stores = (r[1] as List<Store>).where((s) => s.hasPickup).toList();
        addressId ??= addresses!.where((a) => a.isDefault).firstOrNull?.id ?? addresses!.firstOrNull?.id;
        storeId ??= stores!.firstOrNull?.id;
        error = null;
      });
    } catch (e) {
      if (mounted) setState(() => error = e);
    }
  }

  Future<void> _submit() async {
    if (type == 'delivery' && addressId == null) return toast(context, T.of('need_address'), error: true);
    if (type == 'pickup' && storeId == null) return toast(context, T.of('need_store'), error: true);
    final st = context.read<AppState>();
    setState(() => busy = true);
    try {
      final o = await st.api.createOrder({
        'deliveryType': type,
        if (type == 'delivery') 'addressId': addressId,
        if (type == 'pickup') 'storeId': storeId,
        'paymentMethod': pay,
        if (bonus > 0) 'useBonus': bonus.round(),
        if (phone.text.trim().isNotEmpty) 'contactPhone': phone.text.trim(),
        if (comment.text.trim().isNotEmpty) 'comment': comment.text.trim(),
      });
      st.refreshCart().catchError((_) {});
      st.refreshUser().catchError((_) {});
      if (!mounted) return;
      await showDialog(
        context: context,
        builder: (c) => AlertDialog(
          icon: const Icon(Icons.check_circle, color: K.green, size: 56),
          title: Text(T.of('order_done')),
          content: Text('${T.fmt('order_number', {'n': o.number})}\n${T.of('total')}: ${T.money(o.total)}'
              '${o.bonusEarned > 0 ? '\n${T.of('bonus_earned')}: +${T.number(o.bonusEarned)}' : ''}'),
          actions: [FilledButton(onPressed: () => Navigator.pop(c), child: Text(T.of('done')))],
        ),
      );
      if (!mounted) return;
      Navigator.of(context).pushReplacement(MaterialPageRoute(builder: (_) => OrderDetailScreen(orderId: o.id)));
    } catch (e) {
      if (mounted) showErr(context, e);
    } finally {
      if (mounted) setState(() => busy = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final st = context.watch<AppState>();
    final s = st.cart.summary;
    final balance = st.user?.bonusBalance ?? 0;
    final fee = type == 'delivery' ? s.deliveryFee : 0;
    final maxBonus = (s.subtotal + fee).clamp(0, balance).toDouble();
    if (bonus > maxBonus) bonus = maxBonus;
    final total = (s.subtotal + fee - bonus).clamp(0, double.infinity);
    return Scaffold(
      appBar: AppBar(title: Text(T.of('checkout'))),
      body: error != null
          ? ErrorView(error!, _load)
          : addresses == null
              ? const Loading()
              : ListView(padding: const EdgeInsets.all(16), children: [
                  SegmentedButton<String>(
                    segments: [
                      ButtonSegment(value: 'delivery', label: Text(T.of('delivery')), icon: const Icon(Icons.local_shipping_outlined)),
                      ButtonSegment(value: 'pickup', label: Text(T.of('pickup')), icon: const Icon(Icons.storefront_outlined)),
                    ],
                    selected: {type},
                    onSelectionChanged: (v) => setState(() => type = v.first),
                    style: SegmentedButton.styleFrom(selectedBackgroundColor: K.yellow, selectedForegroundColor: K.ink),
                  ),
                  const SizedBox(height: 16),
                  if (type == 'delivery') ...[
                    _h(T.of('address')),
                    for (final a in addresses!)
                      _RadioTile(
                        selected: addressId == a.id,
                        title: a.title,
                        subtitle: a.line,
                        icon: Icons.home_outlined,
                        onTap: () => setState(() => addressId = a.id),
                      ),
                    TextButton.icon(
                      onPressed: () async {
                        final a = await Navigator.of(context).push<Address>(MaterialPageRoute(builder: (_) => const AddressFormScreen()));
                        if (a != null) {
                          addressId = a.id;
                          await _load();
                        }
                      },
                      icon: const Icon(Icons.add_location_alt_outlined),
                      label: Text(T.of('add_address')),
                    ),
                  ] else ...[
                    _h(T.of('choose_store')),
                    for (final s in stores!)
                      _RadioTile(
                        selected: storeId == s.id,
                        title: s.name,
                        subtitle: '${s.city}, ${s.address} · ${s.hours}',
                        icon: Icons.storefront_outlined,
                        onTap: () => setState(() => storeId = s.id),
                      ),
                  ],
                  const SizedBox(height: 12),
                  _h(T.of('payment')),
                  Wrap(spacing: 8, runSpacing: 8, children: [
                    for (final m in const ['cash', 'card', 'click', 'payme', 'app'])
                      ChoiceChip(label: Text(T.of('pay_$m')), selected: pay == m, onSelected: (_) => setState(() => pay = m)),
                  ]),
                  if (balance > 0) ...[
                    const SizedBox(height: 16),
                    _h(T.of('use_bonus')),
                    Text(T.fmt('bonus_available', {'s': T.money(balance)}), style: const TextStyle(color: K.dim)),
                    Slider(
                      value: bonus,
                      min: 0,
                      max: maxBonus <= 0 ? 1 : maxBonus,
                      activeColor: K.red,
                      onChanged: maxBonus <= 0 ? null : (v) => setState(() => bonus = (v / 100).round() * 100.0),
                    ),
                    Text('−${T.money(bonus)}', style: const TextStyle(fontWeight: FontWeight.w700)),
                  ],
                  const SizedBox(height: 16),
                  TextField(controller: phone, keyboardType: TextInputType.phone, decoration: InputDecoration(labelText: T.of('contact_phone'), prefixIcon: const Icon(Icons.phone))),
                  const SizedBox(height: 10),
                  TextField(controller: comment, maxLines: 2, decoration: InputDecoration(labelText: T.of('comment'))),
                  const SizedBox(height: 18),
                  Container(
                    padding: const EdgeInsets.all(16),
                    decoration: const ShapeDecoration(color: K.paper, shape: TicketBorder(notch: 10, side: BorderSide(color: K.line))),
                    child: Column(children: [
                      KvRow(T.of('subtotal'), T.money(s.subtotal)),
                      if (s.savings > 0) KvRow(T.of('savings'), '−${T.money(s.savings)}', color: K.green),
                      if (type == 'delivery') KvRow(T.of('delivery_fee'), fee == 0 ? T.of('free') : T.money(fee)),
                      if (bonus > 0) KvRow(T.of('bonus_used'), '−${T.money(bonus)}'),
                      const Divider(),
                      KvRow(T.of('total'), T.money(total), bold: true),
                    ]),
                  ),
                  const SizedBox(height: 18),
                  FilledButton(
                    onPressed: busy || st.cart.items.isEmpty ? null : _submit,
                    child: busy ? const SizedBox(width: 22, height: 22, child: CircularProgressIndicator(strokeWidth: 2.5, color: Colors.white)) : Text(T.of('confirm_order')),
                  ),
                  const SizedBox(height: 24),
                ]),
    );
  }

  Widget _h(String t) => Padding(padding: const EdgeInsets.only(bottom: 8), child: Text(t, style: const TextStyle(fontSize: 17, fontWeight: FontWeight.w800)));
}

class _RadioTile extends StatelessWidget {
  final bool selected;
  final String title, subtitle;
  final IconData icon;
  final VoidCallback onTap;
  const _RadioTile({required this.selected, required this.title, required this.subtitle, required this.icon, required this.onTap});
  @override
  Widget build(BuildContext context) => Padding(
        padding: const EdgeInsets.only(bottom: 8),
        child: Material(
          color: selected ? K.redL : K.paper,
          shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12), side: BorderSide(color: selected ? K.red : K.line, width: selected ? 2 : 1)),
          child: InkWell(
            borderRadius: BorderRadius.circular(12),
            onTap: onTap,
            child: Padding(
              padding: const EdgeInsets.all(12),
              child: Row(children: [
                Icon(icon, color: selected ? K.red : K.dim),
                const SizedBox(width: 12),
                Expanded(
                  child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                    Text(title, style: const TextStyle(fontWeight: FontWeight.w700)),
                    Text(subtitle, style: const TextStyle(color: K.dim, fontSize: 13)),
                  ]),
                ),
                Icon(selected ? Icons.radio_button_checked : Icons.radio_button_off, color: selected ? K.red : K.dim),
              ]),
            ),
          ),
        ),
      );
}
