import 'package:flutter/material.dart';
import 'package:provider/provider.dart';

import '../i18n.dart';
import '../models.dart';
import '../state.dart';
import '../theme.dart';
import '../widgets.dart';
import 'addresses.dart';
import 'auth.dart';
import 'bonus.dart';
import 'orders.dart';

class ProfileScreen extends StatelessWidget {
  const ProfileScreen({super.key});

  void _go(BuildContext c, Widget w) => Navigator.of(c).push(MaterialPageRoute(builder: (_) => w));

  @override
  Widget build(BuildContext context) {
    final st = context.watch<AppState>();
    final u = st.user;
    return Scaffold(
      appBar: AppBar(title: Text(T.of('nav_profile'))),
      body: ListView(padding: const EdgeInsets.all(16), children: [
        if (!st.loggedIn)
          Container(
            padding: const EdgeInsets.all(20),
            decoration: const ShapeDecoration(color: K.paper, shape: TicketBorder(notch: 12, side: BorderSide(color: K.line))),
            child: Column(children: [
              const Icon(Icons.account_circle_outlined, size: 64, color: K.red),
              const SizedBox(height: 8),
              Text(T.of('login_needed'), textAlign: TextAlign.center, style: const TextStyle(fontSize: 18, fontWeight: FontWeight.w700)),
              const SizedBox(height: 4),
              Text(T.of('signup_gift'), textAlign: TextAlign.center, style: const TextStyle(color: K.dim)),
              const SizedBox(height: 14),
              FilledButton(onPressed: () => _go(context, const AuthScreen()), child: Text('${T.of('login')} / ${T.of('register')}')),
            ]),
          )
        else ...[
          Row(children: [
            CircleAvatar(
              radius: 32,
              backgroundColor: K.red,
              child: Text((u?.fullName.isNotEmpty ?? false) ? u!.fullName.characters.first.toUpperCase() : '?', style: const TextStyle(color: Colors.white, fontSize: 26, fontWeight: FontWeight.w800)),
            ),
            const SizedBox(width: 14),
            Expanded(
              child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                Text(u?.fullName ?? '', style: const TextStyle(fontSize: 20, fontWeight: FontWeight.w800)),
                Text(u?.phone ?? '', style: const TextStyle(color: K.dim)),
              ]),
            ),
            IconButton(icon: const Icon(Icons.edit_outlined), onPressed: () => _go(context, const EditProfileScreen())),
          ]),
          const SizedBox(height: 16),
          Material(
            color: K.yellow,
            shape: const TicketBorder(notch: 10),
            child: InkWell(
              customBorder: const TicketBorder(notch: 10),
              onTap: () => _go(context, const BonusScreen()),
              child: Padding(
                padding: const EdgeInsets.all(16),
                child: Row(children: [
                  const Icon(Icons.card_giftcard, size: 30),
                  const SizedBox(width: 12),
                  Expanded(
                    child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                      Text(T.of('bonus_card'), style: const TextStyle(fontWeight: FontWeight.w800)),
                      Text(T.of('bonus_balance'), style: const TextStyle(fontSize: 12)),
                    ]),
                  ),
                  Text(T.money(u?.bonusBalance ?? 0), style: const TextStyle(fontSize: 20, fontWeight: FontWeight.w800, fontStyle: FontStyle.italic)),
                ]),
              ),
            ),
          ),
          const SizedBox(height: 16),
          _group([
            _tile(Icons.receipt_long_outlined, T.of('my_orders'), () => _go(context, const OrdersScreen())),
            _tile(Icons.favorite_border, T.of('favorites'), () => _go(context, const FavoritesScreen())),
            _tile(Icons.place_outlined, T.of('addresses'), () => _go(context, const AddressesScreen())),
          ]),
        ],
        const SizedBox(height: 12),
        _group([
          _tile(Icons.storefront_outlined, T.of('stores'), () => _go(context, const StoresScreen())),
          _tile(Icons.language, T.of('language'), () => _langPicker(context), trailing: Text(st.lang.toUpperCase(), style: const TextStyle(fontWeight: FontWeight.w700))),
          if (st.loggedIn) _tile(Icons.tune, T.of('settings'), () => _go(context, const SettingsScreen())),
          if (st.loggedIn) _tile(Icons.password, T.of('change_password'), () => _go(context, const ChangePasswordScreen())),
        ]),
        if (st.loggedIn) ...[
          const SizedBox(height: 12),
          _group([
            _tile(Icons.logout, T.of('logout'), () async {
              final ok = await showDialog<bool>(
                context: context,
                builder: (c) => AlertDialog(
                  title: Text('${T.of('logout')}?'),
                  actions: [
                    TextButton(onPressed: () => Navigator.pop(c, false), child: Text(T.of('no'))),
                    FilledButton(onPressed: () => Navigator.pop(c, true), child: Text(T.of('yes'))),
                  ],
                ),
              );
              if (ok == true) st.logout();
            }, color: K.red),
          ]),
        ],
        const SizedBox(height: 24),
        Center(child: Text('Korzinka 3D · v1.0', style: TextStyle(color: K.dim.withValues(alpha: .7), fontSize: 12))),
      ]),
    );
  }

  Widget _group(List<Widget> children) => Card(
        clipBehavior: Clip.antiAlias,
        child: Column(children: [
          for (var i = 0; i < children.length; i++) ...[if (i > 0) const Divider(height: 1, indent: 56), children[i]],
        ]),
      );

  Widget _tile(IconData i, String t, VoidCallback onTap, {Widget? trailing, Color? color}) => ListTile(
        leading: Icon(i, color: color ?? K.ink),
        title: Text(t, style: TextStyle(fontWeight: FontWeight.w600, color: color)),
        trailing: trailing ?? const Icon(Icons.chevron_right),
        onTap: onTap,
      );
}

void _langPicker(BuildContext context) {
  final st = context.read<AppState>();
  showModalBottomSheet(
    context: context,
    showDragHandle: true,
    backgroundColor: K.paper,
    builder: (c) => SafeArea(
      child: Column(mainAxisSize: MainAxisSize.min, children: [
        for (final (code, name) in const [('uz', 'O‘zbekcha'), ('ru', 'Русский'), ('en', 'English')])
          ListTile(
            leading: Icon(st.lang == code ? Icons.radio_button_checked : Icons.radio_button_off, color: K.red),
            title: Text(name, style: const TextStyle(fontWeight: FontWeight.w600)),
            onTap: () {
              Navigator.pop(c);
              st.setLang(code);
            },
          ),
      ]),
    ),
  );
}

// ------------------------------------------------------------------ избранное

class FavoritesScreen extends StatelessWidget {
  const FavoritesScreen({super.key});
  @override
  Widget build(BuildContext context) {
    final st = context.read<AppState>();
    final favCount = context.select<AppState, int>((s) => s.favIds.length);
    return Scaffold(
      appBar: AppBar(title: Text(T.of('favorites'))),
      body: Async<List<Product>>(
        key: ValueKey(favCount),
        load: st.api.favorites,
        builder: (context, list, reload) => list.isEmpty
            ? EmptyView(icon: Icons.favorite_border, title: T.of('no_favorites'))
            : RefreshIndicator(
                onRefresh: reload,
                child: GridView.builder(
                  padding: const EdgeInsets.all(12),
                  gridDelegate: productGrid(context),
                  itemCount: list.length,
                  itemBuilder: (_, i) => ProductCard(list[i]),
                ),
              ),
      ),
    );
  }
}

// ------------------------------------------------------------------ филиалы

class StoresScreen extends StatelessWidget {
  const StoresScreen({super.key});
  @override
  Widget build(BuildContext context) {
    final st = context.read<AppState>();
    return Scaffold(
      appBar: AppBar(title: Text(T.of('stores'))),
      body: Async<List<Store>>(
        load: st.api.stores,
        builder: (context, list, reload) {
          final byCity = <String, List<Store>>{};
          for (final s in list) {
            byCity.putIfAbsent(s.city, () => []).add(s);
          }
          return RefreshIndicator(
            onRefresh: reload,
            child: ListView(padding: const EdgeInsets.all(12), children: [
              for (final e in byCity.entries) ...[
                Padding(padding: const EdgeInsets.fromLTRB(4, 8, 4, 8), child: Text(e.key, style: const TextStyle(fontSize: 18, fontWeight: FontWeight.w800))),
                for (final s in e.value)
                  Card(
                    margin: const EdgeInsets.only(bottom: 8),
                    child: Padding(
                      padding: const EdgeInsets.all(14),
                      child: Row(crossAxisAlignment: CrossAxisAlignment.start, children: [
                        Container(
                          width: 44,
                          height: 44,
                          decoration: BoxDecoration(color: K.red, borderRadius: BorderRadius.circular(10)),
                          child: const Icon(Icons.storefront, color: Colors.white),
                        ),
                        const SizedBox(width: 12),
                        Expanded(
                          child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                            Text(s.name, style: const TextStyle(fontWeight: FontWeight.w800, fontSize: 16)),
                            Text(s.address, style: const TextStyle(color: K.dim)),
                            const SizedBox(height: 6),
                            Wrap(spacing: 6, runSpacing: 6, children: [
                              PromoBadge(s.hours, color: s.isOpen24h ? K.green : K.rail),
                              if (s.hasPickup) PromoBadge(T.of('has_pickup'), color: K.yellow, fg: K.ink),
                            ]),
                            if ((s.phone ?? '').isNotEmpty) ...[
                              const SizedBox(height: 6),
                              Row(children: [const Icon(Icons.phone, size: 16, color: K.dim), const SizedBox(width: 4), Text(s.phone!)]),
                            ],
                          ]),
                        ),
                      ]),
                    ),
                  ),
              ],
            ]),
          );
        },
      ),
    );
  }
}

// ------------------------------------------------------------------ настройки (Sozlamalar)

class SettingsScreen extends StatefulWidget {
  const SettingsScreen({super.key});
  @override
  State<SettingsScreen> createState() => _SettingsScreenState();
}

class _SettingsScreenState extends State<SettingsScreen> {
  UserSettings? s;
  Object? error;

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    try {
      final v = await context.read<AppState>().api.settings();
      if (mounted) setState(() => s = v);
    } catch (e) {
      if (mounted) setState(() => error = e);
    }
  }

  Future<void> _save(Map<String, dynamic> patch) async {
    try {
      final v = await context.read<AppState>().api.updateSettings(patch);
      if (mounted) setState(() => s = v);
    } catch (e) {
      if (mounted) showErr(context, e);
    }
  }

  @override
  Widget build(BuildContext context) {
    final v = s;
    return Scaffold(
      appBar: AppBar(title: Text(T.of('settings'))),
      body: error != null
          ? ErrorView(error!, _load)
          : v == null
              ? const Loading()
              : ListView(padding: const EdgeInsets.all(12), children: [
                  Card(
                    child: Column(children: [
                      ListTile(
                        leading: const Icon(Icons.language),
                        title: Text(T.of('language')),
                        trailing: DropdownButton<String>(
                          value: v.language,
                          underline: const SizedBox(),
                          items: const [
                            DropdownMenuItem(value: 'uz', child: Text('Oʻzbekcha')),
                            DropdownMenuItem(value: 'ru', child: Text('Русский')),
                            DropdownMenuItem(value: 'en', child: Text('English')),
                          ],
                          onChanged: (l) async {
                            if (l == null) return;
                            await _save({'language': l});
                            if (context.mounted) context.read<AppState>().setLang(l);
                          },
                        ),
                      ),
                      ListTile(
                        leading: const Icon(Icons.volume_up_outlined),
                        title: Text(T.of('sound')),
                        subtitle: Slider(value: v.volume.clamp(0, 1), activeColor: K.red, onChanged: (x) => setState(() => v.volume = x), onChangeEnd: (x) => _save({'volume': x})),
                      ),
                      SwitchListTile(secondary: const Icon(Icons.music_note_outlined), title: Text(T.of('music')), value: v.music, onChanged: (x) => _save({'music': x})),
                    ]),
                  ),
                  const SizedBox(height: 12),
                  Card(
                    child: Column(children: [
                      ListTile(
                        leading: const Icon(Icons.touch_app_outlined),
                        title: Text(T.of('sensitivity')),
                        subtitle: Slider(
                          value: v.mouseSensitivity.clamp(0.1, 3),
                          min: 0.1,
                          max: 3,
                          activeColor: K.red,
                          onChanged: (x) => setState(() => v.mouseSensitivity = x),
                          onChangeEnd: (x) => _save({'mouseSensitivity': double.parse(x.toStringAsFixed(2))}),
                        ),
                      ),
                      SwitchListTile(secondary: const Icon(Icons.swap_vert), title: Text(T.of('invert_y')), value: v.invertY, onChanged: (x) => _save({'invertY': x})),
                      SwitchListTile(secondary: const Icon(Icons.vibration), title: Text(T.of('camera_shake')), value: v.cameraShake, onChanged: (x) => _save({'cameraShake': x})),
                      ListTile(
                        leading: const Icon(Icons.high_quality_outlined),
                        title: Text(T.of('graphics')),
                        subtitle: Padding(
                          padding: const EdgeInsets.only(top: 8),
                          child: SegmentedButton<String>(
                            segments: [for (final q in const ['low', 'medium', 'high']) ButtonSegment(value: q, label: Text(T.of('q_$q')))],
                            selected: {v.graphicsQuality},
                            onSelectionChanged: (x) => _save({'graphicsQuality': x.first}),
                            style: SegmentedButton.styleFrom(selectedBackgroundColor: K.yellow),
                          ),
                        ),
                      ),
                    ]),
                  ),
                ]),
    );
  }
}

// ------------------------------------------------------------------ профиль / пароль

class EditProfileScreen extends StatefulWidget {
  const EditProfileScreen({super.key});
  @override
  State<EditProfileScreen> createState() => _EditProfileScreenState();
}

class _EditProfileScreenState extends State<EditProfileScreen> {
  late final name = TextEditingController(text: context.read<AppState>().user?.fullName ?? '');
  late final email = TextEditingController(text: context.read<AppState>().user?.email ?? '');
  bool busy = false;

  @override
  Widget build(BuildContext context) => Scaffold(
        appBar: AppBar(title: Text(T.of('edit_profile'))),
        body: ListView(padding: const EdgeInsets.all(16), children: [
          TextField(controller: name, decoration: InputDecoration(labelText: T.of('full_name'))),
          const SizedBox(height: 12),
          TextField(controller: email, keyboardType: TextInputType.emailAddress, decoration: InputDecoration(labelText: T.of('email'))),
          const SizedBox(height: 20),
          FilledButton(
            onPressed: busy
                ? null
                : () async {
                    setState(() => busy = true);
                    final st = context.read<AppState>();
                    try {
                      await st.api.updateMe({'fullName': name.text.trim(), if (email.text.trim().isNotEmpty) 'email': email.text.trim()});
                      await st.refreshUser();
                      if (context.mounted) {
                        toast(context, T.of('saved'));
                        Navigator.pop(context);
                      }
                    } catch (e) {
                      if (context.mounted) showErr(context, e);
                    } finally {
                      if (mounted) setState(() => busy = false);
                    }
                  },
            child: Text(T.of('save')),
          ),
        ]),
      );
}

class ChangePasswordScreen extends StatefulWidget {
  const ChangePasswordScreen({super.key});
  @override
  State<ChangePasswordScreen> createState() => _ChangePasswordScreenState();
}

class _ChangePasswordScreenState extends State<ChangePasswordScreen> {
  final cur = TextEditingController();
  final next = TextEditingController();
  bool busy = false;

  @override
  Widget build(BuildContext context) => Scaffold(
        appBar: AppBar(title: Text(T.of('change_password'))),
        body: ListView(padding: const EdgeInsets.all(16), children: [
          TextField(controller: cur, obscureText: true, decoration: InputDecoration(labelText: T.of('current_password'))),
          const SizedBox(height: 12),
          TextField(controller: next, obscureText: true, decoration: InputDecoration(labelText: T.of('new_password'))),
          const SizedBox(height: 20),
          FilledButton(
            onPressed: busy
                ? null
                : () async {
                    setState(() => busy = true);
                    try {
                      await context.read<AppState>().api.changePassword(cur.text, next.text);
                      if (context.mounted) {
                        toast(context, T.of('saved'));
                        Navigator.pop(context);
                      }
                    } catch (e) {
                      if (context.mounted) showErr(context, e);
                    } finally {
                      if (mounted) setState(() => busy = false);
                    }
                  },
            child: Text(T.of('save')),
          ),
        ]),
      );
}
