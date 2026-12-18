import 'package:flutter/material.dart';

import 'theme.dart';

/// Логотип «korzinka 3D» для старых экранов Flutter (раньше жил в main.dart).
class Logo extends StatelessWidget {
  final double size;
  final bool light;
  const Logo({super.key, this.size = 40, this.light = false});
  @override
  Widget build(BuildContext context) => Row(mainAxisSize: MainAxisSize.min, children: [
        Container(
          width: size,
          height: size,
          decoration: BoxDecoration(color: light ? Colors.white : K.red, borderRadius: BorderRadius.circular(size * .22)),
          child: Icon(Icons.shopping_basket_outlined, color: light ? K.red : Colors.white, size: size * .62),
        ),
        SizedBox(width: size * .25),
        Text('korzinka', style: TextStyle(fontSize: size * .5, fontWeight: FontWeight.w800, color: light ? Colors.white : K.red, letterSpacing: -.5)),
        Text(' 3D', style: TextStyle(fontSize: size * .5, fontWeight: FontWeight.w800, color: K.yellow)),
      ]);
}
