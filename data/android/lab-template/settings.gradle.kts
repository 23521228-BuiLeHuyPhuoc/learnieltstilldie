// Phòng lab Android của Trạm học: project dùng chung để chấm bài Phần 2 Xưởng Kotlin.
// Server chép code bài tập vào app/src/main/kotlin/vn/tramhoc/lab/bai, test vào app/src/test/kotlin/vn/tramhoc/lab/bai, rồi chạy gradle.
pluginManagement {
  repositories {
    google {
      content {
        includeGroupByRegex("androidx.*")
        includeGroupByRegex("com\\.android.*")
        includeGroupByRegex("com\\.google.*")
      }
    }
    mavenCentral()
    gradlePluginPortal()
  }
}

dependencyResolutionManagement {
  repositoriesMode.set(RepositoriesMode.FAIL_ON_PROJECT_REPOS)
  repositories {
    google {
      content {
        includeGroupByRegex("androidx.*")
        includeGroupByRegex("com\\.android.*")
        includeGroupByRegex("com\\.google.*")
      }
    }
    mavenCentral()
  }
}

plugins {
  id("org.gradle.toolchains.foojay-resolver-convention") version "1.0.0"
}

rootProject.name = "TramHocLab"
include(":app")
