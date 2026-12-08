// Flutter 3.47+ 는 material.dart 사용 중단을 알립니다. 지도(flutter_map)가 아직 이것을 써서 함께 둡니다.
// ignore: deprecated_member_use
import 'package:flutter/material.dart';

import '../app_scope.dart';
import '../theme.dart';
import '../widgets/home_button.dart';
import 'about_screen.dart';
import 'artrun_screen.dart';
import 'chat_screen.dart';
import 'courses_screen.dart';
import 'my_courses_screen.dart';
import 'welcome_screen.dart';

/// 탭 5개(웹 휴대폰 아래 탭 줄과 같음): 코스 찾기 · 내 코스(즐겨찾기·완주한 코스) · 아트런 · 코치(챗봇) · 기준 안내. 아래쪽 탭.
/// 순서를 바꾸면 `home_button.dart` 의 [HomeTab] 번호도 같이 바꿉니다.

class HomeShell extends StatefulWidget {
  const HomeShell({super.key, this.askWelcome = false});

  /// 처음 켰을 때(아직 인사를 안 봤으면) 인사 화면부터
  final bool askWelcome;

  @override
  State<HomeShell> createState() => _HomeShellState();
}

class _HomeShellState extends State<HomeShell> {
  int _tab = 0;

  /// 🏠 을 누를 때마다 1씩 올려 코스 찾기 화면을 새로 만듭니다(검색·칩·지도·목록이 처음 상태로, 새로 불러옴).
  int _homeVersion = 0;

  /// 코스 찾기를 내 맞춤 추천 조건(선호 거리 · 수준 난이도)으로 열지 (프로필 메뉴에서 고르면 true, 🏠 이면 false)
  bool _recommend = false;

  bool _goHome(GoHomeNotification _) {
    setState(() {
      _tab = 0;
      _homeVersion++;
      _recommend = false;
    });
    return true;
  }

  /// 프로필 말풍선 메뉴의 내 코스 · 기준 안내 · 내 맞춤 추천
  bool _goTab(GoTabNotification n) {
    setState(() {
      _tab = n.tab;
      if (n.recommend) {
        _homeVersion++; // 코스 찾기를 새로 만들어 맞춤 조건으로 불러옴
        _recommend = true;
      }
    });
    return true;
  }

  @override
  Widget build(BuildContext context) {
    final profile = AppScope.of(context).profile;
    return ListenableBuilder(
      listenable: profile,
      builder: (context, _) {
        if (widget.askWelcome && !profile.loaded) return Scaffold(backgroundColor: AppColors.surface); // 불러오는 잠깐
        if (widget.askWelcome && !profile.welcomed) return const WelcomeScreen();
        return _tabs();
      },
    );
  }

  Widget _tabs() {
    return Scaffold(
      // IndexedStack: 탭을 바꿔도 코스 찾기의 조건·목록·지도 위치를 그대로 둡니다.
      // 🏠 은 코스 찾기만 새로 만들고, 다른 탭(코치 대화 등)은 그대로 둡니다.
      body: NotificationListener<GoHomeNotification>(
        onNotification: _goHome,
        child: NotificationListener<GoTabNotification>(
          onNotification: _goTab,
          child: IndexedStack(
            index: _tab,
            children: [
              CoursesScreen(key: ValueKey('courses-$_homeVersion'), recommend: _recommend),
              const MyCoursesScreen(),
              const ArtrunScreen(),
              const ChatScreen(),
              // 기준 안내의 게임 배너는 계속 움직여서, 그 탭이 안 보일 때는 움직임을 멈춤(배터리 · 테스트 기다림)
              TickerMode(enabled: _tab == 4, child: const AboutScreen()),
            ],
          ),
        ),
      ),
      bottomNavigationBar: NavigationBar(
        selectedIndex: _tab,
        onDestinationSelected: (i) => setState(() => _tab = i),
        destinations: const [
          NavigationDestination(icon: Icon(Icons.terrain_outlined), selectedIcon: Icon(Icons.terrain), label: '코스 찾기'),
          NavigationDestination(icon: Icon(Icons.favorite_border), selectedIcon: Icon(Icons.favorite), label: '내 코스'),
          NavigationDestination(icon: Icon(Icons.gesture_outlined), selectedIcon: Icon(Icons.gesture), label: '아트런'),
          NavigationDestination(icon: Icon(Icons.chat_bubble_outline), selectedIcon: Icon(Icons.chat_bubble), label: '코치'),
          NavigationDestination(icon: Icon(Icons.info_outline), selectedIcon: Icon(Icons.info), label: '기준 안내'),
        ],
      ),
    );
  }
}
