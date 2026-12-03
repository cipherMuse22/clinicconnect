import 'package:flutter/material.dart';
import 'package:google_fonts/google_fonts.dart';

const kTeal = Color(0xFF0F766E);
const kTealDark = Color(0xFF115E59);
const kTealSoft = Color(0xFFCCEBE7);
const kNavy = Color(0xFF0F172A);
const kMuted = Color(0xFF475569);
const kSubtle = Color(0xFF64748B);
const kBorder = Color(0xFFE2E8F0);
const kBorderStrong = Color(0xFFCBD5E1);
const kPageBg = Color(0xFFF8FAFC);
const kCalled = Color(0xFFB4451D); // burnt orange, only for the 'called' alert

const kBrandGradient = LinearGradient(
  colors: [Color(0xFF0F172A), Color(0xFF0F766E)],
  begin: Alignment.topLeft,
  end: Alignment.bottomRight,
);

ThemeData buildTheme() {
  final scheme = ColorScheme.fromSeed(seedColor: kTeal, brightness: Brightness.light).copyWith(primary: kTeal, surface: Colors.white);
  final radius = BorderRadius.circular(14);
  final base = ThemeData(brightness: Brightness.light).textTheme;
  final text = GoogleFonts.plusJakartaSansTextTheme(base).apply(bodyColor: kNavy, displayColor: kNavy);
  return ThemeData(
    textTheme: text,
    useMaterial3: true,
    colorScheme: scheme,
    scaffoldBackgroundColor: kPageBg,
    pageTransitionsTheme: const PageTransitionsTheme(builders: {
      TargetPlatform.android: FadeUpwardsPageTransitionsBuilder(),
      TargetPlatform.iOS: FadeUpwardsPageTransitionsBuilder(),
      TargetPlatform.windows: FadeUpwardsPageTransitionsBuilder(),
      TargetPlatform.macOS: FadeUpwardsPageTransitionsBuilder(),
      TargetPlatform.linux: FadeUpwardsPageTransitionsBuilder(),
      TargetPlatform.fuchsia: FadeUpwardsPageTransitionsBuilder(),
    }),
    appBarTheme: const AppBarTheme(
      backgroundColor: kPageBg,
      foregroundColor: kNavy,
      elevation: 0,
      scrolledUnderElevation: 0,
      centerTitle: false,
      titleTextStyle: TextStyle(color: kNavy, fontSize: 20, fontWeight: FontWeight.w800),
    ),
    cardTheme: CardThemeData(
      color: Colors.white,
      elevation: 0,
      margin: EdgeInsets.zero,
      shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(20), side: const BorderSide(color: kBorder)),
    ),
    filledButtonTheme: FilledButtonThemeData(
      style: FilledButton.styleFrom(
        minimumSize: const Size.fromHeight(52),
        shape: RoundedRectangleBorder(borderRadius: radius),
        textStyle: const TextStyle(fontSize: 16, fontWeight: FontWeight.w600),
      ),
    ),
    outlinedButtonTheme: OutlinedButtonThemeData(
      style: OutlinedButton.styleFrom(
        minimumSize: const Size.fromHeight(52),
        shape: RoundedRectangleBorder(borderRadius: radius),
        side: const BorderSide(color: kBorderStrong),
        textStyle: const TextStyle(fontSize: 16, fontWeight: FontWeight.w600),
      ),
    ),
    inputDecorationTheme: InputDecorationTheme(
      filled: true,
      fillColor: Colors.white,
      border: OutlineInputBorder(borderRadius: radius, borderSide: const BorderSide(color: kBorderStrong)),
      enabledBorder: OutlineInputBorder(borderRadius: radius, borderSide: const BorderSide(color: kBorderStrong)),
      focusedBorder: OutlineInputBorder(borderRadius: radius, borderSide: const BorderSide(color: kTeal, width: 2)),
      errorBorder: OutlineInputBorder(borderRadius: radius, borderSide: const BorderSide(color: Color(0xFFDC2626), width: 1.5)),
      focusedErrorBorder: OutlineInputBorder(borderRadius: radius, borderSide: const BorderSide(color: Color(0xFFDC2626), width: 2)),
      errorStyle: const TextStyle(color: Color(0xFFB91C1C), fontWeight: FontWeight.w600, fontSize: 13),
      labelStyle: const TextStyle(color: kMuted, fontWeight: FontWeight.w600),
      contentPadding: const EdgeInsets.symmetric(horizontal: 16, vertical: 16),
    ),
    navigationBarTheme: NavigationBarThemeData(
      backgroundColor: Colors.white,
      indicatorColor: kTealSoft,
      iconTheme: WidgetStateProperty.resolveWith((states) => IconThemeData(color: states.contains(WidgetState.selected) ? kTeal : kSubtle)),
      labelTextStyle: WidgetStateProperty.resolveWith((states) => TextStyle(fontSize: 12, fontWeight: FontWeight.w700, color: states.contains(WidgetState.selected) ? kNavy : kSubtle)),
    ),
    chipTheme: ChipThemeData(
      shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(20)),
      side: const BorderSide(color: kBorderStrong),
      backgroundColor: Colors.white,
      selectedColor: kTeal,
      labelStyle: const TextStyle(fontWeight: FontWeight.w600),
    ),
    snackBarTheme: SnackBarThemeData(behavior: SnackBarBehavior.floating, shape: RoundedRectangleBorder(borderRadius: radius)),
  );
}
