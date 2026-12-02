plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
}

android {
    namespace = "iq.dolma.sitalbayt"
    compileSdk = 35

    defaultConfig {
        applicationId = "iq.dolma.sitalbayt"
        minSdk = 23
        targetSdk = 35
        versionCode = 1
        versionName = "0.1-alpha"
    }

    buildTypes {
        debug {
            applicationIdSuffix = ".alpha"
            versionNameSuffix = "-alpha"
        }
        release {
            isMinifyEnabled = false
        }
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
    kotlinOptions {
        jvmTarget = "17"
    }
}
