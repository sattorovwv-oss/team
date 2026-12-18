import 'dart:io';

import 'package:flutter/foundation.dart';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:mime/mime.dart';
import 'package:permission_handler/permission_handler.dart';
import 'package:webview_flutter/webview_flutter.dart';
import 'package:webview_flutter_android/webview_flutter_android.dart';

/// Игра команды (папка web/ репозитория team), собранная в assets/game.
/// Её раздаёт маленький сервер внутри приложения на localhost: так модули,
/// localStorage, звук и микрофон работают ровно как в браузере.
const _root = 'assets/game';
const _port = 8080;

Future<void> main() async {
  WidgetsFlutterBinding.ensureInitialized();
  SystemChrome.setEnabledSystemUIMode(SystemUiMode.immersiveSticky);
  await _serve();
  runApp(const MaterialApp(debugShowCheckedModeBanner: false, home: GameScreen()));
}

Future<void> _serve() async {
  final server = await HttpServer.bind(InternetAddress.loopbackIPv4, _port, shared: true);
  server.listen((req) async {
    var path = Uri.decodeComponent(req.uri.path);
    if (path == '/' || path.isEmpty) path = '/index.html';
    final res = req.response;
    try {
      final data = await rootBundle.load('$_root$path');
      res.headers.contentType = ContentType.parse(_type(path));
      res.headers.set('Cache-Control', 'no-cache');
      res.add(data.buffer.asUint8List(data.offsetInBytes, data.lengthInBytes));
    } catch (_) {
      res.statusCode = HttpStatus.notFound;
    }
    await res.close();
  });
}

String _type(String path) {
  if (path.endsWith('.js')) return 'text/javascript; charset=utf-8';
  if (path.endsWith('.css')) return 'text/css; charset=utf-8';
  if (path.endsWith('.html')) return 'text/html; charset=utf-8';
  if (path.endsWith('.svg')) return 'image/svg+xml';
  if (path.endsWith('.woff2')) return 'font/woff2';
  return lookupMimeType(path) ?? 'application/octet-stream';
}

class GameScreen extends StatefulWidget {
  const GameScreen({super.key});
  @override
  State<GameScreen> createState() => _GameScreenState();
}

class _GameScreenState extends State<GameScreen> {
  late final WebViewController _web;
  bool _loading = true;
  DateTime _lastBack = DateTime(0);

  @override
  void initState() {
    super.initState();
    _web = WebViewController(
      onPermissionRequest: (req) async {
        final mic = req.types.contains(WebViewPermissionResourceType.microphone);
        if (!mic || await Permission.microphone.request().isGranted) {
          await req.grant();
        } else {
          await req.deny();
        }
      },
    )
      ..setJavaScriptMode(JavaScriptMode.unrestricted)
      // Без масштаба двумя пальцами: иначе второй палец отменяет касание первого.
      ..enableZoom(false)
      ..setBackgroundColor(const Color(0xFFD8232A))
      ..setNavigationDelegate(NavigationDelegate(onPageFinished: (_) => setState(() => _loading = false)))
      ..setOnConsoleMessage((m) => debugPrint('[game] ${m.message}'));
    final android = _web.platform;
    if (android is AndroidWebViewController) {
      android.setMediaPlaybackRequiresUserGesture(false);
      if (kDebugMode) AndroidWebViewController.enableDebugging(true);
    }
    _web.loadRequest(Uri.parse('http://localhost:$_port/index.html'));
  }

  /// «Назад» закрывает открытое окно игры (как Esc), второе нажатие подряд выходит.
  Future<void> _back() async {
    final now = DateTime.now();
    if (now.difference(_lastBack) < const Duration(seconds: 2)) {
      SystemNavigator.pop();
      return;
    }
    _lastBack = now;
    await _web.runJavaScript(
        "window.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',code:'Escape',bubbles:true}))");
  }

  @override
  Widget build(BuildContext context) => PopScope(
        canPop: false,
        onPopInvokedWithResult: (didPop, _) => didPop ? null : _back(),
        child: Scaffold(
          backgroundColor: const Color(0xFFD8232A),
          body: Stack(children: [
            WebViewWidget(controller: _web),
            if (_loading) const Center(child: CircularProgressIndicator(color: Colors.white)),
          ]),
        ),
      );
}
