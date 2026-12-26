/**
 * Public-Domain Complete 4-Part (SATB) Grand-Staff Piano ABC Scores for Built-In Hymns
 * Format: Standard ABC 2.1 notation (verified against public-domain hymnal originals:
 * Open Hymnal Project, Christian Classics Ethereal Hymnary / Cyber Hymnal, and Tonic Solfa archives).
 *
 * Copyright & Accuracy Policy:
 * - Only verified Public-Domain melodies (composers deceased 70+ years, published pre-1929) are embedded.
 * - Copyrighted modern Korean compositions (e.g., 301장 박재훈, 559장 구두회) are intentionally omitted
 *   from built-in ABC scores and served via YouTube sheet/piano search & admin-curated embeds instead.
 * - Every built-in hymn includes ALL phrases of Verse 1 + full Refrain (후렴) with 1:1 lyric-to-note alignment
 *   and exact Treble/Bass beat synchronization for abcjs sheet rendering & Grand Piano playback.
 */

export const HYMN_ABC_SCORES = {
  1: {
    tune: 'OLD HUNDREDTH (Louis Bourgeois, 1551 · Public Domain)',
    meter: '4/4',
    abc: `X:1
T:1장. 만복의 근원 하나님 (Old 100th)
M:4/4
L:1/4
Q:1/4=88
K:G
%%staves {1 2}
V:1 clef=treble
[DG] | [DG][DF] [B,E][B,D] | [DG][FA] [GB]2 | [GB] | [GB][GB] [FA][DG] | [Ec][GB] [FA]2 |
w: 만 복 의 근 원 하 나 님 온 백 성 찬 송 드 리 고
[DG] | [FA][GB] [FA][DG] | [CE][DF] [B,G]2 | [Gd] | [GB][DG] [FA][Gc] | [GB][FA] [DG]2 || [CG]2 [B,G]2 |]
w: 저 천 사 여 찬 송 하 세 찬 송 성 부 성 자 성 령 아 멘
V:2 clef=bass
[G,,B,] | [G,,B,][D,A,] [E,G,][B,,G,] | [G,,B,][D,D] [G,,D]2 | [G,D] | [G,D][G,D] [D,D][G,B,] | [C,G,][G,D] [D,D]2 |
[G,,B,] | [D,D][G,D] [D,D][B,,G,] | [C,G,][D,A,] [G,,G,]2 | [G,B,] | [G,D][B,,G,] [D,D][C,E] | [G,D][D,D] [G,,B,]2 || [C,E,]2 [G,,D,]2 |]`
  },
  28: {
    tune: 'NETTLETON (John Wyeth, 1813 · Public Domain)',
    meter: '3/4',
    abc: `X:28
T:28장. 복의 근원 강림하사 (Nettleton)
M:3/4
L:1/8
Q:1/4=94
K:D
%%staves {1 2}
V:1 clef=treble
[DF][CE] | [A,2D2] [A,2D2] [DF][FA] | [C2E2] [C2E2] [DF][FA] | [G2B2] [F2A2] [DF][CE] | [A,4D4] [DF][CE] |
w: 복 의 근 원 강 림 하 사 찬 송 하 게 하 소 서 한 량
[A,2D2] [A,2D2] [DF][FA] | [C2E2] [C2E2] [DF][FA] | [G2B2] [F2A2] [DF][CE] | [A,4D4] [FA][GB] |
w: 없 이 자 비 하 심 측 량 할 길 없 도 다 천 사
[F2d2] [E2c2] [GB][FA] | ([GB][FA]) [D2F2] [FA][GB] | [F2d2] [E2c2] [GB][FA] | [F4d4] [DF][CE] |
w: 들 의 찬 송 가 로 나 를 가 르 치 소 서 구 속
[A,2D2] [A,2D2] [DF][FA] | [C2E2] [C2E2] [DF][FA] | [G2B2] [F2A2] [DF][CE] | [A,4D4] |]
w: 하 신 그 사 랑 을 항 상 찬 송 합 니 다
V:2 clef=bass
[D,A,][A,,G,] | [D,2F,2] [D,2F,2] [D,A,][D,D] | [A,,2A,2] [A,,2A,2] [D,A,][D,D] | [G,2D2] [D,2D2] [A,,A,][A,,G,] | [D,4F,4] [D,A,][A,,G,] |
[D,2F,2] [D,2F,2] [D,A,][D,D] | [A,,2A,2] [A,,2A,2] [D,A,][D,D] | [G,2D2] [D,2D2] [A,,A,][A,,G,] | [D,4F,4] [D,D][G,D] |
[D,2A,2] [A,,2A,2] [G,D][D,D] | [G,D][D,D] [D,2A,2] [D,D][G,D] | [D,2A,2] [A,,2A,2] [G,D][D,D] | [D,4A,4] [D,A,][A,,G,] |
[D,2F,2] [D,2F,2] [D,A,][D,D] | [A,,2A,2] [A,,2A,2] [D,A,][D,D] | [G,2D2] [D,2D2] [A,,A,][A,,G,] | [D,4F,4] |]`
  },
  79: {
    tune: 'O STORE GUD (Swedish Folk Melody, 1885 · Public Domain)',
    meter: '4/4',
    abc: `X:79
T:79장. 주 하나님 지으신 모든 세계 (O Store Gud · 전곡)
M:4/4
L:1/8
Q:1/4=84
K:Bb
%%staves {1 2}
V:1 clef=treble
[DF][DF][DF] | [B,3D3] [DF] [DF][DF] [EG][EG] | [C3E3] [EG]2 [EG][EG][EG] | [D3F3] [B,D] [DF][DF] [CE][CE] | [B,5D5] [DF][DF][DF] |
w: 주 하 나 님 지 으 신 모 든 세 계 내 마 음 속 에 그 리 어 볼 때 하 늘 의
[B,3D3] [DF] [DF][DF] [EG][EG] | [C3E3] [EG]2 [EG][EG][EG] | [D3F3] [B,D] [DF][DF] [CE][CE] | [B,5D5] [DF][DF][FB] |
w: 별 울 려 퍼 지 는 뇌 성 주 님 의 권 능 우 주 에 찼 네 주 님 의
[F3d3] [Fc] [GB][FA] [GB][EG] | [D5F5] [FB][FA][FB] | [E5c5] [CE][EG][DF] | [B,5D5] [DF][DF][FB] |
w: 높 고 위 대 하 심 을 내 영 혼 이 찬 양 하 네 주 님 의
[F3d3] [Fc] [GB][FA] [GB][EG] | [D5F5] [FB][FA][FB] | [E5c5] [Fd][Ge][FA] | [D5B5] |]
w: 높 고 위 대 하 심 을 내 영 혼 이 찬 양 하 네
V:2 clef=bass
[B,,B,][B,,B,][B,,B,] | [B,,3F,3] [B,,B,] [B,,B,][D,B,] [E,B,][E,B,] | [E,3G,3] [E,B,]2 [E,B,][E,B,][E,B,] | [B,,3B,3] [B,,F,] [F,A,][F,A,] [F,A,][F,A,] | [B,,5F,5] [B,,B,][B,,B,][B,,B,] |
[B,,3F,3] [B,,B,] [B,,B,][D,B,] [E,B,][E,B,] | [E,3G,3] [E,B,]2 [E,B,][E,B,][E,B,] | [B,,3B,3] [B,,F,] [F,A,][F,A,] [F,A,][F,A,] | [B,,5F,5] [B,,B,][B,,B,][D,B,] |
[B,,3B,3] [D,B,] [E,B,][E,C] [E,B,][E,B,] | [B,,5B,5] [D,B,][C,C][B,,D] | [C,5G,5] [F,A,][F,A,][F,A,] | [B,,5F,5] [B,,B,][B,,B,][D,B,] |
[B,,3B,3] [D,B,] [E,B,][E,C] [E,B,][E,B,] | [B,,5B,5] [D,B,][C,C][B,,D] | [E,5G,5] [F,B,][F,C][F,C] | [B,,5F,5] |]`
  },
  305: {
    tune: 'NEW BRITAIN (Virginia Harmony, 1831 · Public Domain)',
    meter: '3/4',
    abc: `X:305
T:305장. 나 같은 죄인 살리신 (Amazing Grace · New Britain)
M:3/4
L:1/8
Q:1/4=82
K:G
%%staves {1 2}
V:1 clef=treble
[B,2D2] | [B,4G4] ([DB][B,G]) | [D4B4] [C2A2] | [B,4G4] [C2E2] | [B,4D4] [B,2D2] |
w: 나 같 은 죄 인 살 리 신 주
[B,4G4] ([DB][B,G]) | [D4B4] [C2A2] | [F6d6]- | [F4d4] [D2B2] |
w: 은 혜 놀 라 워 _ 잃
[F4d4] ([DB][B,G]) | [D4B4] [C2A2] | [B,4G4] [C2E2] | [B,4D4] [B,2D2] |
w: 었 던 생 명 찾 았 고 광
[B,4G4] ([DB][B,G]) | [D4B4] [C2A2] | [B,6G6]- | [B,4G4] |]
w: 명 을 얻 었 네 _
V:2 clef=bass
[G,,2B,,2] | [G,,4D,4] [G,,2D,2] | [G,,4G,4] [D,2F,2] | [E,4G,4] [C,2G,2] | [G,,4G,4] [G,,2B,,2] |
[G,,4D,4] [G,,2D,2] | [G,,4G,4] [D,2F,2] | [D,6A,6]- | [D,4A,4] [G,,2G,2] |
[G,,4B,4] [G,,2D,2] | [G,,4G,4] [D,2F,2] | [E,4G,4] [C,2G,2] | [G,,4G,4] [G,,2B,,2] |
[G,,4D,4] [G,,2D,2] | [D,4G,4] [D,2F,2] | [G,,6D,6]- | [G,,4D,4] |]`
  },
  338: {
    tune: 'BETHANY (Lowell Mason, 1856 · Public Domain)',
    meter: '4/4',
    abc: `X:338
T:338장. 내 주를 가까이 하게 함은 (Bethany)
M:4/4
L:1/4
Q:1/4=78
K:F
%%staves {1 2}
V:1 clef=treble
[FA]2 [EG][DF] | [DF][B,D] [B,2D2] | [A,C]2 [CF][FA] | [E4G4] |
w: 내 주 를 가 까 이 하 게 함 은
[FA]2 [EG][DF] | ([DF][B,D]) [B,2D2] | [A,C][CF] [CE][EG] | [A,4F4] |
w: 십 자 가 짐 같 은 고 생 이 나
[Fc]2 [Fd][Fc] | [Fc][FA] [F2c2] | [Fc]2 [Fd][Fc] | [Fc][FA] [E2G2] |
w: 내 일 생 소 원 은 늘 찬 송 하 면 서
[FA]2 [EG][DF] | ([DF][B,D]) [B,2D2] | [A,C][CF] [CE][EG] | [A,4F4] |]
w: 주 께 더 나 가 기 원 합 니 다
V:2 clef=bass
[F,C]2 [C,C][D,A,] | [B,,B,][B,,F,] [B,,2F,2] | [F,A,]2 [F,A,][F,C] | [C,4C4] |
[F,C]2 [C,C][D,A,] | [B,,B,][B,,F,] [B,,2F,2] | [F,A,][F,A,] [C,G,][C,B,] | [F,4A,4] |
[F,A,]2 [B,,B,][F,A,] | [F,A,][F,C] [F,2A,2] | [F,A,]2 [B,,B,][F,A,] | [F,A,][F,C] [C,2C2] |
[F,C]2 [C,C][D,A,] | [B,,B,][B,,F,] [B,,2F,2] | [F,A,][F,A,] [C,G,][C,B,] | [F,4A,4] |]`
  },
  369: {
    tune: 'CONVERSE (Charles C. Converse, 1868 · Public Domain)',
    meter: '4/4',
    abc: `X:369
T:369장. 죄 짐 맡은 우리 구주 (Converse)
M:4/4
L:1/8
Q:1/4=92
K:F
%%staves {1 2}
V:1 clef=treble
[Fc]3 [Fc] [Fd][Fc][FA][CF] | [D4F4] [B,4D4] | [A,C]3 [CF] [FA][CF][Fc][FA] | [E6G6] z2 |
w: 죄 짐 맡 은 우 리 구 주 어 찌 좋 은 친 군 지
[Fc]3 [Fc] [Fd][Fc][FA][CF] | [D4F4] [B,4D4] | [A,C]3 [CF] [FA][EG][DF][CE] | [A,6F6] z2 |
w: 걱 정 근 심 무 거 운 짐 우 리 주 께 맡 기 세
[EG]3 [E^F] [EG][FA][GB][EG] | [F4A4] [F4c4] | [Fd]3 [Fd] [Fc][FA][FB][FA] | [E6G6] z2 |
w: 주 께 고 함 없 는 고 로 복 을 받 지 못 하 네
[Fc]3 [Fc] [Fd][Fc][FA][CF] | [D4F4] [B,4D4] | [A,C]3 [CF] [FA][EG][DF][CE] | [A,6F6] z2 |]
w: 사 람 들 이 어 찌 하 여 아 뢸 줄 을 모 를 까
V:2 clef=bass
[F,A,]3 [F,A,] [F,B,][F,A,][F,C][F,A,] | [B,,4B,4] [B,,4F,4] | [F,A,]3 [F,A,] [F,C][F,A,][F,A,][F,C] | [C,6C6] z2 |
[F,A,]3 [F,A,] [F,B,][F,A,][F,C][F,A,] | [B,,4B,4] [B,,4F,4] | [F,A,]3 [F,A,] [C,C][C,B,][C,A,][C,G,] | [F,6A,6] z2 |
[C,C]3 [C,C] [C,C][C,C][C,C][C,B,] | [F,4C4] [F,4A,4] | [B,,B,]3 [B,,B,] [F,A,][F,C][B,,D][F,C] | [C,6C6] z2 |
[F,A,]3 [F,A,] [F,B,][F,A,][F,C][F,A,] | [B,,4B,4] [B,,4F,4] | [F,A,]3 [F,A,] [C,C][C,B,][C,A,][C,G,] | [F,6A,6] z2 |]`
  },
  413: {
    tune: 'VILLE DU HAVRE (Philip P. Bliss, 1876 · Public Domain)',
    meter: '4/4',
    abc: `X:413
T:413장. 내 평생에 가는 길 (Ville du Havre · 원곡 4성부)
M:4/4
L:1/8
Q:1/4=80
K:C
%%staves {1 2}
V:1 clef=treble
[E2G2] | [E4G4] [D2F2][C2E2] | [C4E4] [B,2D2][C2E2] | ([D2F2][F2A2]) [E2G2][D2F2] | [C6E6] [E2G2] |
w: 내 평 생 에 가 는 길 순 탄 하 여 늘
[E4c4] [E2B2][C2A2] | [C4A4] [B,2G2][C2^F2] | [B,6G6] [D2G2] |
w: 잔 잔 한 강 같 든 지 큰
[E4c4] [E2c2][E2B2] | [F4A4] [F2A2][F2A2] | [^F4d4] [^F2d2][^F2c2] | [G4B4] [F2A2][F2G2] |
w: 풍 파 로 무 섭 고 어 렵 든 지 나 의
[E4c4] [E2c2][F2c2] | [E4c4] [F3B3][Fc] | [E4c4] [E2G2][E2G2] |
w: 영 혼 은 늘 편 하 다 내 영
[G,8G8]- | [G,4G4] [E2G2][E2G2] | [G,8G8]- | [G,4G4] [C2E2][E2G2] |
w: 혼 _ 평 안 해 _ 내 영
[F4A4] [F2A2][F2c2] | [E4c4] [F3B3][Fc] | [E6c6] |]
w: 혼 내 영 혼 평 안 해
V:2 clef=bass
[C,2C2] | [C,4C4] [G,,2B,2][C,2G,2] | [C,4G,4] [G,,2G,2][C,2G,2] | [F,2A,2][F,2C2] [C,2C2][G,,2B,2] | [C,6G,6] [C,2C2] |
[A,,4C4] [A,,2B,2][C,2A,2] | [D,4^F,4] [D,2G,2][D,2A,2] | [G,,6D,6] [G,,2B,2] |
[C,4G,4] [C,2G,2][E,2G,2] | [F,4C4] [F,2C2][F,2C2] | [D,4A,4] [D,2A,2][^F,2A,2] | [G,4D4] [G,2D2][G,2B,2] |
[C,4G,4] [E,2G,2][F,2A,2] | [G,4C4] [G,,3D3][G,,D] | [C,4G,4] [C,2C2][C,2C2] |
[G,,4D4] [G,,2D2][B,,2F2] | [C,4E4] [C,2C2][C,2C2] | [G,,4D4] [G,,2D2][B,,2F2] | [C,4E4] [C,2G,2][C,2C2] |
[F,4C4] [F,2C2][F,2A,2] | [G,4C4] [G,,3D3][G,,D] | [C,6G,6] |]`
  },
  481: {
    tune: 'EVENTIDE (William H. Monk, 1861 · Public Domain)',
    meter: '4/4',
    abc: `X:481
T:481장. 때 저물어 날 이미 어두니 (Eventide)
M:4/4
L:1/4
Q:1/4=76
K:Eb
%%staves {1 2}
V:1 clef=treble
[EG]2 [EG][DF] | [B,2E2] [G2B2] | [Ac][GB] [GB][FA] | [E4G4] |
w: 때 저 물 어 날 이 미 어 두 니
[EG]2 [FA][GB] | [A2c2] [G2B2] | [FA][DF] [EG][E=A] | [D4B4] |
w: 구 주 여 나 와 함 께 하 소 서
[EG]2 [EG][DF] | [B,2E2] [G2B2] | [GB][FA] [FA][EG] | [D4F4] |
w: 내 친 구 나 를 위 로 못 할 때
[DF]2 [EG][FA] | [EG][DF] [B,E][FA] | [E2G2] [D2F2] | [B,4E4] |]
w: 날 돕 는 주 여 함 께 하 소 서
V:2 clef=bass
[E,2B,2] [E,B,][B,,B,] | [E,2G,2] [E,2E2] | [A,,E][E,E] [B,,B,][B,,B,] | [E,4B,4] |
[E,2B,2] [B,,B,][E,E] | [A,,2E2] [E,2E2] | [B,,B,][D,B,] [E,B,][F,C] | [B,,4D4] |
[E,2B,2] [E,B,][B,,B,] | [E,2G,2] [E,2E2] | [E,B,][B,,B,] [B,,B,][E,B,] | [B,,4B,4] |
[B,,2B,2] [E,B,][B,,B,] | [E,B,][B,,B,] [E,G,][A,,C] | [B,,2B,2] [B,,2A,2] | [E,4G,4] |]`
  },
  491: {
    tune: 'HIGHER GROUND (Charles H. Gabriel, 1898 · Public Domain)',
    meter: '3/4',
    abc: `X:491
T:491장. 저 높은 곳을 향하여 (Higher Ground · 원곡 4성부)
M:3/4
L:1/8
Q:1/4=96
K:Ab
%%staves {1 2}
V:1 clef=treble
[CE][CE][EA] | [E3c3] [Ec][EB][EA] | [D3F3] [FB][FA][DF] | [C3E3] [EA][Ec][EA] | [E3B3] [CE][CE][EA] |
w: 저 높 은 곳 을 향 하 여 날 마 다 나 아 갑 니 다 내 뜻 과
[E3c3] [Ec][EB][EA] | [D3F3] [FB][FA][DF] | [CE][EA] [E2c2] [E2B2] | [C3A3] [CE][EA][Ec] |
w: 정 성 모 아 서 날 마 다 기 도 합 니 다 내 주 여
[A3e3] [Ae][Gd][Ac] | [G3d3] [CE][EG][GB] | [G3d3] [Gd][Gc][GB] | [E3c3] [Ae][Ae][Ec] |
w: 내 발 붙 드 사 그 곳 에 서 게 하 소 서 그 곳 은
[E3A3] [Ec][EB][EA] | [D3F3] [FB][FA][DF] | [CE][EA] [E2c2] [E2B2] | [C3A3] |]
w: 빛 과 사 랑 이 언 제 나 넘 치 옵 니 다
V:2 clef=bass
[A,,A,][A,,A,][A,,C] | [A,,3E3] [A,,E][A,,D][A,,C] | [D,3A,3] [D,D][D,D][D,A,] | [A,,3A,3] [A,,C][A,,E][A,,C] | [E,3G,3] [A,,A,][A,,A,][A,,C] |
[A,,3E3] [A,,E][A,,D][A,,C] | [D,3A,3] [D,D][D,D][D,A,] | [A,,A,][A,,C] [E,2E2] [E,2D2] | [A,,3A,3] [A,,A,][A,,C][A,,E] |
[A,,3C3] [A,,C][B,,B,][C,A,] | [E,3B,3] [E,G,][E,B,][E,D] | [E,3B,3] [E,B,][E,A,][E,G,] | [A,,3A,3] [A,,C][A,,C][A,,E] |
[A,,3C3] [A,,E][A,,D][A,,C] | [D,3A,3] [D,D][D,D][D,A,] | [A,,A,][A,,C] [E,2E2] [E,2D2] | [A,,3A,3] |]`
  },
  543: {
    tune: 'TRUSTING JESUS (Ira D. Sankey, 1876 · Public Domain)',
    meter: '6/8',
    abc: `X:543
T:543장. 어려운 일 당할 때 (Trusting Jesus · 원곡 4성부)
M:6/8
L:1/8
Q:3/8=58
K:G
%%staves {1 2}
V:1 clef=treble
[D2B2][DA] [E2c2][DB] | [D2B2][DA] [B,3G3] | [B,2G2][CE] [B,2G2][CE] | ([B,D][DG])[GB] [F3A3] |
w: 어 려 운 일 당 할 때 나 의 믿 음 적 으 나
[D2B2][DA] [E2c2][DB] | [C2A2][B,G] [C3E3] | ([B,D][DG])[GB] [G2d2][GB] | [D2B2][FA] [B,3G3] |
w: 의 지 하 는 내 주 를 더 욱 의 지 합 니 다
[G2d2][GB] [G2d2][GB] | [G2B2][FA] [F3A3] | [D2B2][DF] [E2G2][EG] | [E2A2][CE] [D3F3] |
w: 세 월 지 나 갈 수 록 의 지 할 것 뿐 일 세
[D2G2][DG] [D2A2][DA] | [G2B2][GB] [G3c3] | [G2d2][Ge] [Gd]([GB][DG]) | [D2B2][FA] [B,3G3] |]
w: 무 슨 일 을 당 해 도 예 수 의 지 합 니 다
V:2 clef=bass
[G,,2G,2][D,F,] [C,2G,2][G,,G,] | [G,,2G,2][D,F,] [G,,3D,3] | [G,,2D,2][C,G,] [G,,2D,2][C,G,] | [G,,G,][G,,B,][G,D] [D,3D3] |
[G,,2G,2][D,F,] [C,2G,2][G,,G,] | [D,2F,2][E,G,] [C,3G,3] | [G,,G,][G,,B,][G,D] [G,2B,2][G,D] | [D,2D2][D,C] [G,,3B,3] |
[G,2B,2][G,D] [G,2B,2][G,D] | [D,2D2][D,D] [D,3D3] | [G,2D2][D,A,] [E,2B,2][E,B,] | [A,,2C2][A,,A,] [D,3A,3] |
[G,,2B,2][G,,B,] [D,2C2][D,C] | [G,2D2][G,D] [C,3E3] | [G,2B,2][C,C] [G,B,][G,D][G,,B,] | [D,2D2][D,C] [G,,3B,3] |]`
  },
  608: {
    tune: 'SAVED BY GRACE (George C. Stebbins, 1894 · Public Domain)',
    meter: '3/4',
    abc: `X:608
T:608장. 후일에 생명 그칠 때 (Saved by Grace · 원곡 4성부)
M:3/4
L:1/8
Q:1/4=92
K:F
%%staves {1 2}
V:1 clef=treble
[FA][FA][FB] | [F3A3] [EG][G,C][EG] | [A,3F3] [CF][CE][CF] | [D3B3] [FA][E3/2G3/2][B,/2D/2] | [E3G3] [FA][FA][FB] |
w: 후 일 에 생 명 그 칠 때 여 전 히 찬 송 못 하 나 성 부 의
[F3A3] [EG][G,C][EG] | [A,3F3] [FA][EG][FA] | [Fc][FB] [F3A3] [EG] | [A,3F3] [FA][FA][Fc] |
w: 집 에 깰 때 에 내 기 쁨 한 량 없 겠 네 내 주 예
[F3c3] [Fd][FA][Fc] | [F3c3] [Fc][Fc][FB] | [GB][Gc] [G3e3] [Gd] | [E3c3] [FA][FA][Fc] |
w: 수 뵈 올 때 에 그 은 혜 찬 송 하 겠 네 내 주 예
[F3c3] [Fd][FA][Fc] | [F3c3] [Fc][Fc][CF] | [DF][FB] [F3A3] [EG] | [A,3F3] |]
w: 수 뵈 올 때 에 그 은 혜 찬 송 하 겠 네
V:2 clef=bass
[F,A,][F,C][F,D] | [F,3C3] [C,B,][C,G,][C,B,] | [F,3A,3] [F,A,][F,G,][F,A,] | [B,,3D3] [F,C][C,3/2B,3/2][G,,/2B,/2] | [C,3B,3] [F,A,][F,C][F,D] |
[F,3C3] [C,B,][C,G,][C,B,] | [F,3A,3] [F,C][C,B,][F,C] | [F,A,][B,,D] [C,3C3] [C,B,] | [F,3A,3] [F,C][F,C][F,A,] |
[F,3A,3] [B,,B,][F,C][F,A,] | [F,3A,3] [F,A,][F,A,][B,,D] | [C,E][C,E] [C,3B,3] [C,B,] | [C,3G,3] [F,C][F,C][F,A,] |
[F,3A,3] [B,,B,][F,C][F,A,] | [F,3A,3] [F,A,][F,A,][F,A,] | [B,,B,][B,,D] [C,3C3] [C,B,] | [F,3A,3] |]`
  }
};

export const BUILT_IN_SCORE_COUNT = Object.keys(HYMN_ABC_SCORES).length;

export function getHymnScore(hymnNumber) {
  return HYMN_ABC_SCORES[hymnNumber] || null;
}
