// 플레이어 담당
let playerX = 300;
let playerY = 350;

function updatePlayer() {
  if (keyIsDown(LEFT_ARROW)) playerX -= 4;
  if (keyIsDown(RIGHT_ARROW)) playerX += 4;
}

function drawPlayer() {
  fill(50, 100, 255);
  circle(playerX, playerY, 40);
}
