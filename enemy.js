// 적 담당 - 초귀여운 붕어빵 적
let enemyX;
let enemyY = 0;

function setupEnemy() {
  enemyX = random(50, width - 50);
}

function updateEnemy() {
  enemyY += 3;
  // 좌우로 살짝 흔들리며 움직이는 효과 추가
  enemyX += sin(frameCount * 0.08) * 0.8;

  if (enemyY > height + 30) {
    enemyY = -30;
    enemyX = random(50, width - 50);
  }
}

function drawEnemy() {
  push();
  translate(enemyX, enemyY);

  // 헤엄치듯 살짝 기울어지며 흔들리는 효과
  rotate(sin(frameCount * 0.1) * 0.12);

  // --- 1. 구워진 빵 테두리 (따뜻한 카라멜 브라운) ---
  noStroke();
  fill(145, 80, 35);
  ellipse(0, 0, 62, 42); // 더 통통해진 몸통

  // 부드럽게 퍼지는 두 갈래 꼬리
  ellipse(-32, -8, 22, 14);
  ellipse(-32, 8, 22, 14);
  triangle(-18, 0, -34, -14, -34, 14);

  // --- 2. 노릇노릇한 붕어빵 몸통 ---
  fill(245, 178, 82);
  ellipse(0, 0, 55, 35);

  // 안쪽 노란 꼬리
  ellipse(-30, -7, 17, 10);
  ellipse(-30, 7, 17, 10);
  triangle(-16, 0, -31, -11, -31, 11);

  // --- 3. 둥근 지느러미 ---
  fill(225, 140, 58);
  // 등지느러미
  beginShape();
  vertex(-6, -15);
  quadraticVertex(2, -26, 11, -14);
  endShape(CLOSE);
  // 배지느러미
  beginShape();
  vertex(-4, 15);
  quadraticVertex(3, 24, 10, 14);
  endShape(CLOSE);

  // --- 4. 붕어빵 비늘 무늬 (U자 형태) ---
  noFill();
  stroke(205, 122, 45);
  strokeWeight(1.8);
  arc(-4, -5, 8, 8, -HALF_PI, HALF_PI);
  arc(-4, 5, 8, 8, -HALF_PI, HALF_PI);
  arc(-12, 0, 8, 8, -HALF_PI, HALF_PI);

  // --- 5. 깜찍한 표정 ---
  // 크고 동그란 눈
  noStroke();
  fill(45, 30, 20);
  circle(13, -3, 7.5);

  // 눈동자 하이라이트
  fill(255);
  circle(14.5, -4.5, 2.8);
  circle(11.8, -1.8, 1.3);

  // 타원형 볼터치
  fill(255, 130, 145, 210);
  ellipse(14, 5.5, 9, 5.5);

  // 귀여운 'ω' 모양 입
  noFill();
  stroke(110, 55, 25);
  strokeWeight(1.6);
  arc(20.5, 2.5, 4.5, 4, 0, PI);
  arc(24.5, 2.5, 4.5, 4, 0, PI);

  pop();
}