import java.util.Properties

plugins {
    id("com.android.application")
    // The Flutter Gradle Plugin must be applied after the Android and Kotlin Gradle plugins.
    id("dev.flutter.flutter-gradle-plugin")
}

// 스토어용 서명 열쇠(업로드 키). android/key.properties 와 .jks 파일은 git 에 올리지 않습니다(.gitignore).
// 파일이 없으면 지금처럼 디버그 키로 서명합니다(로컬 실행용 — 스토어에는 못 올림). 만드는 법: docs/store.md "6. 서명 키 만들기"
val keyProperties = Properties().apply {
    val file = rootProject.file("key.properties")
    if (file.exists()) file.inputStream().use { load(it) }
}
val hasUploadKey = keyProperties.getProperty("storeFile") != null

android {
    namespace = "com.goldmagnet.jeju_hanbakwi"
    // Health Connect 라이브러리(워치 기록, health 패키지)가 API 37 이상으로 컴파일하기를 요구합니다. (targetSdk 는 그대로)
    compileSdk = maxOf(flutter.compileSdkVersion, 37)
    // Flutter 빌드가 이 NDK 버전을 꼭 찾습니다. 없으면 Android Studio > SDK Manager > SDK Tools > NDK 에서 설치하거나
    // 터미널에서: android sdk install ndk/28.2.13676358  (cmdline-tools 의 android.exe)
    ndkVersion = flutter.ndkVersion

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }

    defaultConfig {
        // TODO: Specify your own unique Application ID (https://developer.android.com/studio/build/application-id.html).
        applicationId = "com.goldmagnet.jeju_hanbakwi"
        // You can update the following values to match your application needs.
        // For more information, see: https://flutter.dev/to/review-gradle-config.
        // Health Connect(워치 기록, health 패키지)가 안드로이드 8(API 26) 이상을 요구합니다.
        minSdk = maxOf(flutter.minSdkVersion, 26)
        targetSdk = flutter.targetSdkVersion
        versionCode = flutter.versionCode
        versionName = flutter.versionName
    }

    signingConfigs {
        if (hasUploadKey) {
            create("upload") {
                storeFile = file(keyProperties.getProperty("storeFile"))
                storePassword = keyProperties.getProperty("storePassword")
                keyAlias = keyProperties.getProperty("keyAlias")
                keyPassword = keyProperties.getProperty("keyPassword")
            }
        }
    }

    buildTypes {
        release {
            // 업로드 키가 있으면 그것으로, 없으면 디버그 키로(로컬에서 flutter run --release 가 되게)
            signingConfig = signingConfigs.getByName(if (hasUploadKey) "upload" else "debug")
        }
    }
}

kotlin {
    compilerOptions {
        jvmTarget = org.jetbrains.kotlin.gradle.dsl.JvmTarget.JVM_17
    }
}

flutter {
    source = "../.."
}
