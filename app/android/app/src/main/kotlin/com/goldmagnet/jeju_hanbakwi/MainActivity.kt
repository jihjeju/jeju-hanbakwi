package com.goldmagnet.jeju_hanbakwi

import io.flutter.embedding.android.FlutterFragmentActivity

// Health Connect 권한 창(워치 기록)은 FragmentActivity 에서만 뜹니다. 그래서 FlutterActivity 대신 이것을 씁니다.
class MainActivity : FlutterFragmentActivity()
