import 'package:flutter/material.dart';
import 'screens/login_screen.dart';
import 'screens/profile_screen.dart';
import 'screens/protect_screen.dart';
import 'screens/servers_screen.dart';
import 'screens/tariffs_screen.dart';
import 'state/app_state.dart';

void main() {
  WidgetsFlutterBinding.ensureInitialized();
  runApp(const SecureNetMobileApp());
}

class SecureNetMobileApp extends StatefulWidget {
  final AppState? initialState;

  const SecureNetMobileApp({super.key, this.initialState});

  @override
  State<SecureNetMobileApp> createState() => _SecureNetMobileAppState();
}

class _SecureNetMobileAppState extends State<SecureNetMobileApp> {
  late final AppState _state;
  late final bool _ownsState;

  @override
  void initState() {
    super.initState();
    _ownsState = widget.initialState == null;
    _state = widget.initialState ?? AppState();
    if (_ownsState) {
      _state.initialize();
    }
  }

  @override
  void dispose() {
    if (_ownsState) {
      _state.dispose();
    }
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return MaterialApp(
      title: 'SecureNet Client',
      debugShowCheckedModeBanner: false,
      theme: ThemeData.dark().copyWith(
        scaffoldBackgroundColor: const Color(0xFF0B0F14),
        colorScheme: const ColorScheme.dark(
          primary: Color(0xFF00E676),
          secondary: Color(0xFF38BDF8),
          surface: Color(0xFF111822),
        ),
        inputDecorationTheme: InputDecorationTheme(
          filled: true,
          fillColor: const Color(0xFF0B1016),
          border: OutlineInputBorder(
            borderRadius: BorderRadius.circular(10),
            borderSide: const BorderSide(color: Color(0xFF243345)),
          ),
          enabledBorder: OutlineInputBorder(
            borderRadius: BorderRadius.circular(10),
            borderSide: const BorderSide(color: Color(0xFF243345)),
          ),
        ),
      ),
      home: AnimatedBuilder(
        animation: _state,
        builder: (context, _) {
          if (_state.loading) {
            return const Scaffold(
              body: Center(child: CircularProgressIndicator()),
            );
          }
          if (_state.user == null && !_state.offlineMode) {
            return LoginScreen(appState: _state);
          }

          final pages = [
            ProtectScreen(appState: _state),
            ServersScreen(appState: _state),
            TariffsScreen(appState: _state),
            ProfileScreen(appState: _state),
          ];

          return Scaffold(
            body: pages[_state.currentTab],
            bottomNavigationBar: NavigationBar(
              backgroundColor: const Color(0xFF0F151D),
              indicatorColor: const Color(0xFF142A21),
              selectedIndex: _state.currentTab,
              onDestinationSelected: _state.selectTab,
              destinations: const [
                NavigationDestination(
                  icon: Icon(Icons.shield_outlined),
                  selectedIcon: Icon(Icons.shield, color: Color(0xFF00E676)),
                  label: 'Защита',
                ),
                NavigationDestination(
                  icon: Icon(Icons.public),
                  selectedIcon: Icon(Icons.public, color: Color(0xFF00E676)),
                  label: 'Серверы',
                ),
                NavigationDestination(
                  icon: Icon(Icons.credit_card),
                  selectedIcon: Icon(Icons.credit_card, color: Color(0xFF00E676)),
                  label: 'Тарифы',
                ),
                NavigationDestination(
                  icon: Icon(Icons.person_outline),
                  selectedIcon: Icon(Icons.person, color: Color(0xFF00E676)),
                  label: 'Профиль',
                ),
              ],
            ),
          );
        },
      ),
    );
  }
}
