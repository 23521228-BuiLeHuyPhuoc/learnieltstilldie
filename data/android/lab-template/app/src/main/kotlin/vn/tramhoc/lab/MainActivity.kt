package vn.tramhoc.lab

import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text

// Màn hình chờ của phòng lab. Bài tập không chạy qua đây: server chấm bằng unit test.
class MainActivity : ComponentActivity() {
  override fun onCreate(savedInstanceState: Bundle?) {
    super.onCreate(savedInstanceState)
    setContent { MaterialTheme { Text("Phòng lab Trạm học") } }
  }
}
