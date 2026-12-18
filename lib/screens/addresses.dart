import 'package:flutter/material.dart';
import 'package:provider/provider.dart';

import '../i18n.dart';
import '../models.dart';
import '../state.dart';
import '../theme.dart';
import '../widgets.dart';

class AddressesScreen extends StatefulWidget {
  const AddressesScreen({super.key});
  @override
  State<AddressesScreen> createState() => _AddressesScreenState();
}

class _AddressesScreenState extends State<AddressesScreen> {
  Key k = UniqueKey();

  Future<void> _edit([Address? a]) async {
    final r = await Navigator.of(context).push<Address>(MaterialPageRoute(builder: (_) => AddressFormScreen(address: a)));
    if (r != null) setState(() => k = UniqueKey());
  }

  @override
  Widget build(BuildContext context) {
    final api = context.read<AppState>().api;
    return Scaffold(
      appBar: AppBar(title: Text(T.of('addresses'))),
      floatingActionButton: FloatingActionButton.extended(
        backgroundColor: K.red,
        foregroundColor: Colors.white,
        onPressed: _edit,
        icon: const Icon(Icons.add_location_alt_outlined),
        label: Text(T.of('add_address')),
      ),
      body: Async<List<Address>>(
        key: k,
        load: api.addresses,
        builder: (context, list, reload) => list.isEmpty
            ? EmptyView(icon: Icons.location_off_outlined, title: T.of('no_addresses'))
            : ListView.separated(
                padding: const EdgeInsets.fromLTRB(12, 12, 12, 90),
                itemCount: list.length,
                separatorBuilder: (_, _) => const SizedBox(height: 8),
                itemBuilder: (_, i) {
                  final a = list[i];
                  return Card(
                    child: ListTile(
                      leading: Icon(a.isDefault ? Icons.home : Icons.place_outlined, color: K.red),
                      title: Row(children: [
                        Flexible(child: Text(a.title, style: const TextStyle(fontWeight: FontWeight.w700))),
                        if (a.isDefault) ...[const SizedBox(width: 6), PromoBadge(T.of('default_addr'), color: K.yellow, fg: K.ink)],
                      ]),
                      subtitle: Text(a.line),
                      onTap: () => _edit(a),
                      trailing: IconButton(
                        icon: const Icon(Icons.delete_outline),
                        onPressed: () async {
                          try {
                            await api.deleteAddress(a.id);
                            await reload();
                          } catch (e) {
                            if (context.mounted) showErr(context, e);
                          }
                        },
                      ),
                    ),
                  );
                },
              ),
      ),
    );
  }
}

class AddressFormScreen extends StatefulWidget {
  final Address? address;
  const AddressFormScreen({super.key, this.address});
  @override
  State<AddressFormScreen> createState() => _AddressFormScreenState();
}

class _AddressFormScreenState extends State<AddressFormScreen> {
  final f = GlobalKey<FormState>();
  late final title = TextEditingController(text: widget.address?.title ?? '');
  late final city = TextEditingController(text: widget.address?.city ?? 'Toshkent');
  late final street = TextEditingController(text: widget.address?.street ?? '');
  late final apt = TextEditingController(text: widget.address?.apartment ?? '');
  late final ent = TextEditingController(text: widget.address?.entrance ?? '');
  late final floor = TextEditingController(text: widget.address?.floor ?? '');
  late bool isDefault = widget.address?.isDefault ?? false;
  bool busy = false;

  Future<void> _save() async {
    if (!f.currentState!.validate()) return;
    setState(() => busy = true);
    final api = context.read<AppState>().api;
    final body = {
      'title': title.text.trim(),
      'city': city.text.trim(),
      'street': street.text.trim(),
      if (apt.text.trim().isNotEmpty) 'apartment': apt.text.trim(),
      if (ent.text.trim().isNotEmpty) 'entrance': ent.text.trim(),
      if (floor.text.trim().isNotEmpty) 'floor': floor.text.trim(),
      'isDefault': isDefault,
    };
    try {
      final a = widget.address == null ? await api.addAddress(body) : await api.updateAddress(widget.address!.id, body);
      if (mounted) Navigator.pop(context, a);
    } catch (e) {
      if (mounted) showErr(context, e);
    } finally {
      if (mounted) setState(() => busy = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    String? req(String? v) => (v == null || v.trim().isEmpty) ? '—' : null;
    return Scaffold(
      appBar: AppBar(title: Text(widget.address == null ? T.of('add_address') : widget.address!.title)),
      body: Form(
        key: f,
        child: ListView(padding: const EdgeInsets.all(16), children: [
          TextFormField(controller: title, validator: req, decoration: InputDecoration(labelText: T.of('addr_title'))),
          const SizedBox(height: 10),
          TextFormField(controller: city, validator: req, decoration: InputDecoration(labelText: T.of('city'))),
          const SizedBox(height: 10),
          TextFormField(controller: street, validator: req, decoration: InputDecoration(labelText: T.of('street'))),
          const SizedBox(height: 10),
          Row(children: [
            Expanded(child: TextFormField(controller: apt, decoration: InputDecoration(labelText: T.of('apartment')))),
            const SizedBox(width: 8),
            Expanded(child: TextFormField(controller: ent, decoration: InputDecoration(labelText: T.of('entrance_no')))),
            const SizedBox(width: 8),
            Expanded(child: TextFormField(controller: floor, decoration: InputDecoration(labelText: T.of('floor')))),
          ]),
          SwitchListTile(contentPadding: EdgeInsets.zero, value: isDefault, onChanged: (v) => setState(() => isDefault = v), title: Text(T.of('default_addr'))),
          const SizedBox(height: 12),
          FilledButton(onPressed: busy ? null : _save, child: Text(T.of('save'))),
        ]),
      ),
    );
  }
}
