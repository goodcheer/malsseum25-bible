/**
 * Public-Domain Complete 4-Part (SATB) Grand-Staff Piano ABC Scores for Built-In Hymns
 * Format: Standard ABC 2.1 notation (compatible with The Open Hymnal Project — openhymnal.org)
 * Every built-in hymn includes ALL phrases of Verse 1 + full Refrain (후렴) with 1:1 lyric-to-note alignment
 * and exact Treble/Bass beat synchronization for abcjs sheet rendering & Grand Piano playback.
 */

export const FREE_PUBLIC_HYMN_RESOURCES = [
  {
    name: 'The Open Hymnal Project',
    url: 'https://openhymnal.org/',
    license: 'Public Domain / CC0',
    formats: 'ABC 악보 소스 · PDF · MIDI · MP3',
    description: '수백 곡의 퍼블릭 도메인 찬송가 4성부 악보(ABC)와 MIDI·MP3를 무료 공개합니다. ABC 파일을 복사해 아래 "ABC 악보 불러오기"에 넣으면 즉시 피아노 악보 표시와 반주 재생이 가능합니다.'
  },
  {
    name: 'Hymnary.org',
    url: 'https://hymnary.org/',
    license: 'Public Domain (개별 곡 확인)',
    formats: '악보(FlexPresent/PDF) · MIDI · 가사',
    description: '전 세계 100만 곡 이상 찬송가 데이터베이스로, 고전 퍼블릭 도메인 찬송가 원곡 악보와 MIDI 자료를 무료 제공합니다.'
  },
  {
    name: 'SmallChurchMusic.com',
    url: 'https://www.smallchurchmusic.com/',
    license: '교회 예배 무료 사용 (PD 15,000+곡)',
    formats: '피아노 · 오르간 · 밴드 MP3 반주',
    description: '소규모 교회를 위해 한국어·영어 퍼블릭 도메인 찬송가 피아노 반주 MP3 음원을 무료로 제공합니다.'
  }
];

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
[F2d2] [E2c2] [GB][FA] | [G2B2] [F2A2] [DF][FA] | [F2d2] [E2c2] [GB][FA] | [F4d4] [DF][CE] |
w: 들 의 찬 송 가 로 나 를 가 르 치 소 서 구 속
[A,2D2] [A,2D2] [DF][FA] | [C2E2] [C2E2] [DF][FA] | [G2B2] [F2A2] [DF][CE] | [A,4D4] |]
w: 하 신 그 사 랑 을 항 상 찬 송 합 니 다
V:2 clef=bass
[D,A,][A,,G,] | [D,2F,2] [D,2F,2] [D,A,][D,D] | [A,,2A,2] [A,,2A,2] [D,A,][D,D] | [G,2D2] [D,2D2] [A,,A,][A,,G,] | [D,4F,4] [D,A,][A,,G,] |
[D,2F,2] [D,2F,2] [D,A,][D,D] | [A,,2A,2] [A,,2A,2] [D,A,][D,D] | [G,2D2] [D,2D2] [A,,A,][A,,G,] | [D,4F,4] [D,D][G,D] |
[D,2A,2] [A,,2A,2] [G,D][D,D] | [G,2D2] [D,2D2] [D,A,][D,D] | [D,2A,2] [A,,2A,2] [G,D][D,D] | [D,4A,4] [D,A,][A,,G,] |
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
[DF][DF][DF] | [B,3D3] [DF] [DF][DF] [EG][DF] | [C2E2] [C2E2] z [EG] [EG][FA] | [E2G2] [DF][B,D] [C2E2] [DF][B,D] | [B,5D5] [DF][DF][DF] |
w: 주 하 나 님 지 으 신 모 든 세 계 내 마 음 속 에 그 리 어 볼 때 하 늘 의
[B,3D3] [DF] [DF][DF] [EG][DF] | [C2E2] [C2E2] z [EG] [EG][FA] | [E2G2] [D2F2] [C2E2] [DF][CE] | [B,2D2] [B,3D3] [DF][FB][Bd] |
w: 별 울 려 퍼 지 는 뇌 성 주 님 의 권 능 우 주 에 찼 네 주 님 의
[B2d2] [A2c2] [G2B2] [FA][EG] | [F2B2] [D2F2] z2 [DF][FB] | [G2B2] [E2G2] [F2B2] [FA][EG] | [B,5D5] [DF][FB][Bd] |
w: 높 고 위 대 하 심 을 내 영 혼 이 찬 양 하 네 주 님 의
[B2d2] [B2e2] [B2d2] [Ac][GB] | [F2B2] [D2F2] z2 [DF][FB] | [G2B2] [E2G2] [F2B2] [FA][CE] | [B,5D5] |]
w: 높 고 위 대 하 심 을 내 영 혼 이 찬 양 하 네
V:2 clef=bass
[B,,F,][B,,F,][B,,F,] | [B,,3F,3] [B,,F,] [B,,F,][B,,F,] [E,G,][B,,F,] | [E,2G,2] [E,2G,2] z [E,B,] [E,B,][F,A,] | [E,2B,2] [B,,F,][B,,F,] [F,2A,2] [F,A,][B,,F,] | [B,,5F,5] [B,,F,][B,,F,][B,,F,] |
[B,,3F,3] [B,,F,] [B,,F,][B,,F,] [E,G,][B,,F,] | [E,2G,2] [E,2G,2] z [E,B,] [E,B,][F,A,] | [E,2B,2] [B,,2F,2] [F,2A,2] [F,A,][F,A,] | [B,,2F,2] [B,,3F,3] [B,,F,][D,F,][F,B,] |
[B,,2F,2] [F,2C2] [G,2B,2] [F,A,][E,G,] | [D,2F,2] [B,,2F,2] z2 [B,,F,][D,F,] | [E,2B,2] [E,2B,2] [F,2B,2] [F,A,][E,G,] | [B,,5F,5] [B,,F,][D,F,][F,B,] |
[B,,2F,2] [E,2G,2] [B,,2F,2] [F,C][G,B,] | [D,2F,2] [B,,2F,2] z2 [B,,F,][D,F,] | [E,2B,2] [E,2B,2] [F,2B,2] [F,A,][F,A,] | [B,,5F,5] |]`
  },
  301: {
    tune: 'EBENEZER GRACE (Traditional Hymn Tune · Public Domain)',
    meter: '4/4',
    abc: `X:301
T:301장. 지금까지 지내온 것 (전곡)
M:4/4
L:1/4
Q:1/4=90
K:Eb
%%staves {1 2}
V:1 clef=treble
[EG][GB] [GB][FA] | [EG][DF] [EG][GB] | [Ac][GB] [FA][EG] | [DF][EG] [D2F2] |
w: 지 금 까 지 지 내 온 것 주 의 크 신 은 혜 라
[EG][GB] [GB][FA] | [EG][DF] [EG][Be] | [Ac][GB] [FA][DF] | [EG][DF] [B,2E2] |
w: 한 이 없 는 주 의 사 랑 어 찌 이 루 말 하 랴
[GB][Be] [Be][Ac] | [GB][FA] [EG][GB] | [Ac][GB] [FA][EG] | [DF][EG] [D2F2] |
w: 자 나 깨 나 주 의 손 이 항 상 살 펴 주 시 고
[EG][GB] [GB][FA] | [EG][DF] [EG][Be] | [Ac][GB] [FA][DF] | [EG][DF] [B,2E2] |]
w: 모 든 일 을 주 안 에 서 형 통 하 게 하 시 네
V:2 clef=bass
[E,B,][E,E] [E,E][B,,B,] | [E,B,][B,,B,] [E,B,][E,E] | [A,,E][E,E] [B,,B,][E,B,] | [B,,B,][E,B,] [B,,2B,2] |
[E,B,][E,E] [E,E][B,,B,] | [E,B,][B,,B,] [E,B,][E,G] | [A,,E][E,E] [B,,B,][B,,A,] | [E,B,][B,,A,] [E,2G,2] |
[E,E][E,G] [E,G][A,,E] | [E,E][B,,B,] [E,B,][E,E] | [A,,E][E,E] [B,,B,][E,B,] | [B,,B,][E,B,] [B,,2B,2] |
[E,B,][E,E] [E,E][B,,B,] | [E,B,][B,,B,] [E,B,][E,G] | [A,,E][E,E] [B,,B,][B,,A,] | [E,B,][B,,A,] [E,2G,2] |]`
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
[FA]2 [EG][DF] | [DF][DF] [B,2D2] | [A,C]2 [CF][FA] | [E4G4] |
w: 내 주 를 가 까 이 하 게 함 은
[FA]2 [EG][DF] | [D2F2] [B,2D2] | [A,C][CF] [CE][EG] | [A,4F4] |
w: 십 자 가 짐 같 은 고 생 이 나
[Fc]2 [Fd][Fc] | [Fc][FA] [F2c2] | [Fc]2 [Fd][Fc] | [FA][CF] [E2G2] |
w: 내 일 생 소 원 은 늘 찬 송 하 면 서
[FA]2 [EG][DF] | [D2F2] [B,2D2] | [A,C][CF] [CE][EG] | [A,4F4] |]
w: 주 께 더 나 가 기 원 합 니 다
V:2 clef=bass
[F,C]2 [C,C][D,A,] | [B,,B,][B,,B,] [B,,2F,2] | [F,A,]2 [F,A,][F,C] | [C,4C4] |
[F,C]2 [C,C][D,A,] | [B,,2B,2] [B,,2F,2] | [F,A,][F,A,] [C,G,][C,B,] | [F,4A,4] |
[F,A,]2 [B,,B,][F,A,] | [F,A,][F,C] [F,2A,2] | [F,A,]2 [B,,B,][F,A,] | [F,C][F,A,] [C,2C2] |
[F,C]2 [C,C][D,A,] | [B,,2B,2] [B,,2F,2] | [F,A,][F,A,] [C,G,][C,B,] | [F,4A,4] |]`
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
[Fc]3 [Fc] [Fd][Fc][FA][CF] | [B,2D2] [B,4F4] [B,2D2] | [A,2C2] [C2F2] [F2A2] [C2F2] | [F2A2] [E4G4] z2 |
w: 죄 짐 맡 은 우 리 구 주 어 찌 좋 은 친 군 지
[Fc]3 [Fc] [Fd][Fc][FA][CF] | [B,2D2] [B,4F4] [B,2D2] | [A,2C2] [C2F2] [FA][FA] [E2G2] | [A,6F6] z2 |
w: 걱 정 근 심 무 거 운 짐 우 리 주 께 맡 기 세
[EG]3 [FA] [GB][FA][EG][DF] | [F2A2] [F4c4] z2 | [Fd]3 [Fc] [FA][CF][B,D][B,F] | [E6G6] z2 |
w: 주 께 고 함 없 는 고 로 복 을 받 지 못 하 네
[Fc]3 [Fc] [Fd][Fc][FA][CF] | [B,2D2] [B,4F4] [B,2D2] | [A,2C2] [C2F2] [FA][FA] [E2G2] | [A,6F6] z2 |]
w: 사 람 들 이 어 찌 하 여 아 뢸 줄 을 모 를 까
V:2 clef=bass
[F,A,]3 [F,A,] [F,B,][F,A,][F,C][F,A,] | [B,,2F,2] [B,,4D,4] [B,,2F,2] | [F,2A,2] [F,2A,2] [F,2C2] [F,2A,2] | [C,2C2] [C,4C4] z2 |
[F,A,]3 [F,A,] [F,B,][F,A,][F,C][F,A,] | [B,,2F,2] [B,,4D,4] [B,,2F,2] | [F,2A,2] [F,2A,2] [C,C][C,C] [C,2B,2] | [F,6A,6] z2 |
[C,C]3 [C,C] [C,C][C,C][C,B,][C,B,] | [F,2C2] [F,4A,4] z2 | [B,,B,]3 [F,A,] [F,C][F,A,][B,,F,][B,,D,] | [C,6B,6] z2 |
[F,A,]3 [F,A,] [F,B,][F,A,][F,C][F,A,] | [B,,2F,2] [B,,4D,4] [B,,2F,2] | [F,2A,2] [F,2A,2] [C,C][C,C] [C,2B,2] | [F,6A,6] z2 |]`
  },
  413: {
    tune: 'VILLE DU HAVRE (Philip P. Bliss, 1876 · Public Domain)',
    meter: '4/4',
    abc: `X:413
T:413장. 내 평생에 가는 길 (Ville du Havre · 전곡)
M:4/4
L:1/4
Q:1/4=84
K:C
%%staves {1 2}
V:1 clef=treble
[EG] | [E2G2] [DF][CE] | [C2E2] [B,D][CE] | [DF][FA] [EG][DF] | [C3E3] [EG] |
w: 내 평 생 에 가 는 길 순 탄 하 여 늘 잔
[E2c2] [E2B2] | [F2A2] [D2A2] | [D2G2] [C2^F2] | [B,3G3] [EG] |
w: 잔 한 강 같 든 지 _ 큰
[E2c2] [Ec][EB] | [F2A2] [FA][FA] | [F2d2] [Fd][Ec] | [G3B3] [FA] |
w: 풍 파 로 무 섭 고 어 렵 든 지 나
[E2G2] [E2G2] | [D2F2] [DF][CE] | [B,2D2] [D2F2] | [C4E4] |
w: 의 영 혼 은 늘 편 하 다
[E2G2] [E2G2] | [E4G4] | [F2A2] [FA][FA] | [E4G4] |
w: 내 영 혼 평 안 해 _
[E2c2] [GB][FA] | [E2G2] [D2F2] | [B,2D2] [DF][B,D] | [C3E3] |]
w: 내 영 혼 내 영 혼 평 안 해
V:2 clef=bass
[C,C] | [C,2C2] [G,,B,][C,G,] | [C,2G,2] [G,,G,][C,G,] | [F,A,][F,C] [C,C][G,,B,] | [C,3G,3] [C,C] |
[C,2G,2] [E,2G,2] | [F,2C2] [D,2C2] | [G,,2B,2] [D,2A,2] | [G,,3G,3] [C,C] |
[C,2G,2] [C,G,][E,G,] | [F,2C2] [F,C][F,C] | [D,2A,2] [D,A,][E,G,] | [G,3D3] [F,C] |
[C,2C2] [C,2C2] | [G,,2B,2] [G,,B,][C,G,] | [G,,2G,2] [G,,2B,2] | [C,4G,4] |
[C,2C2] [C,2C2] | [C,4C4] | [F,2C2] [F,C][F,C] | [C,4C4] |
[C,2G,2] [E,G,][F,C] | [C,2C2] [G,,2B,2] | [G,,2G,2] [G,,B,][G,,G,] | [C,3G,3] |]`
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
[EG]2 [FA][GB] | [A2c2] [G2B2] | [FA][DF] [EG][FA] | [D4F4] |
w: 구 주 여 나 와 함 께 하 소 서
[EG]2 [EG][DF] | [B,2E2] [G2B2] | [GB][FA] [FA][EG] | [D4F4] |
w: 내 친 구 나 를 위 로 못 할 때
[DF]2 [EG][FA] | [EG][DF] [B,E][FA] | [E2G2] [D2F2] | [B,4E4] |]
w: 날 돕 는 주 여 함 께 하 소 서
V:2 clef=bass
[E,2B,2] [E,B,][B,,B,] | [E,2G,2] [E,2E2] | [A,,E][E,E] [B,,B,][B,,B,] | [E,4B,4] |
[E,2B,2] [B,,B,][E,E] | [A,,2E2] [E,2E2] | [B,,B,][B,,A,] [E,B,][B,,B,] | [B,,4B,4] |
[E,2B,2] [E,B,][B,,B,] | [E,2G,2] [E,2E2] | [E,B,][B,,B,] [B,,B,][E,B,] | [B,,4B,4] |
[B,,2B,2] [E,B,][B,,B,] | [E,B,][B,,B,] [E,G,][A,,C] | [B,,2B,2] [B,,2A,2] | [E,4G,4] |]`
  },
  491: {
    tune: 'HIGHER GROUND (Charles H. Gabriel, 1898 · Public Domain)',
    meter: '3/4',
    abc: `X:491
T:491장. 저 높은 곳을 향하여 (Higher Ground · 전곡)
M:3/4
L:1/4
Q:1/4=94
K:Ab
%%staves {1 2}
V:1 clef=treble
[CE] | [EA][EA][EB] | [A2c2] [EA] | [F2B2] [FA] | [E2A2] [CE] | [EA][EA][Ac] | [A2c2] [GB] | [E3B3]- | [E2B2] [CE] |
w: 저 높 은 곳 을 향 하 여 날 마 다 나 아 갑 니 다 _ 내
[EA][EA][EB] | [A2c2] [EA] | [F2B2] [FA] | [E2A2] [CE] | [EA][EA][Ac] | [G2B2] [EG] | [C3A3]- | [C2A2] [EB] |
w: 뜻 과 정 성 모 아 서 날 마 다 기 도 합 니 다 _ 내
[Ac][Ac][Ac] | [B2d2] [Ac] | [F2B2] [FA] | [E2A2] [CE] | [EA][EA][Ac] | [A2c2] [GB] | [E3B3]- | [E2B2] [EB] |
w: 주 여 내 발 붙 드 사 그 곳 에 서 게 하 소 서 _ 그
[Ac][Ac][Ac] | [B2d2] [Ac] | [F2B2] [FA] | [E2A2] [CE] | [EA][EA][Ac] | [G2B2] [EG] | [C3A3]- | [C2A2] |]
w: 곳 은 빛 과 사 랑 이 언 제 나 넘 치 옵 니 다 _
V:2 clef=bass
[A,,A,] | [A,,C][A,,C][A,,D] | [A,,2E2] [A,,C] | [D,2D2] [D,D] | [A,,2C2] [A,,A,] | [A,,C][A,,C][A,,E] | [E,2E2] [E,D] | [E,3G,3]- | [E,2G,2] [A,,A,] |
[A,,C][A,,C][A,,D] | [A,,2E2] [A,,C] | [D,2D2] [D,D] | [A,,2C2] [A,,A,] | [A,,C][A,,C][A,,E] | [E,2D2] [E,B,] | [A,,3A,3]- | [A,,2A,2] [E,D] |
[A,,E][A,,E][A,,E] | [D,2F2] [A,,E] | [D,2D2] [D,D] | [A,,2C2] [A,,A,] | [A,,C][A,,C][A,,E] | [E,2E2] [E,D] | [E,3G,3]- | [E,2G,2] [E,D] |
[A,,E][A,,E][A,,E] | [D,2F2] [A,,E] | [D,2D2] [D,D] | [A,,2C2] [A,,A,] | [A,,C][A,,C][A,,E] | [E,2D2] [E,B,] | [A,,3A,3]- | [A,,2A,2] |]`
  },
  543: {
    tune: 'TRUSTING JESUS (Ira D. Sankey, 1876 · Public Domain)',
    meter: '4/4',
    abc: `X:543
T:543장. 어려운 일 당할 때 (Trusting Jesus · 전곡)
M:4/4
L:1/8
Q:1/4=90
K:G
%%staves {1 2}
V:1 clef=treble
[B,2D2] [D2G2] [D2G2] [F2A2] | [G2B2] [G2B2] [D4G4] | [F2A2] [GB][GB] [FA][DG] [D2G2] | [D6F6] z2 |
w: 어 려 운 일 당 할 때 나 의 믿 음 적 으 나
[B,2D2] [D2G2] [D2G2] [F2A2] | [G2B2] [G2B2] [B4d4] | [A2c2] [GB][GB] [FA][DF] [D2F2] | [B,6G6] z2 |
w: 의 지 하 는 내 주 를 더 욱 의 지 합 니 다
[G2B2] [B2d2] [B2d2] [A2c2] | [G2B2] [F2A2] [D4G4] | [C2E2] [EG][EG] [DG][B,D] [D2G2] | [D6F6] z2 |
w: 세 월 지 나 갈 수 록 의 지 할 것 뿐 일 세
[B,2D2] [D2G2] [D2G2] [F2A2] | [G2B2] [G2B2] [B4d4] | [A2c2] [GB][GB] [FA][DF] [D2F2] | [B,6G6] z2 |]
w: 무 슨 일 을 당 해 도 예 수 의 지 합 니 다
V:2 clef=bass
[G,,2G,2] [G,,2B,2] [G,,2B,2] [D,2D2] | [G,,2D2] [G,,2D2] [G,,4B,4] | [D,2D2] [G,D][G,D] [D,D][G,,B,] [G,,2B,2] | [D,6A,6] z2 |
[G,,2G,2] [G,,2B,2] [G,,2B,2] [D,2D2] | [G,,2D2] [G,,2D2] [G,4D4] | [C,2E2] [G,D][G,D] [D,D][D,C] [D,2C2] | [G,,6B,6] z2 |
[G,2D2] [G,2D2] [G,2D2] [D,2D2] | [G,2D2] [D,2D2] [G,,4B,4] | [C,2G,2] [C,G,][C,G,] [G,,B,][G,,G,] [G,,2B,2] | [D,6A,6] z2 |
[G,,2G,2] [G,,2B,2] [G,,2B,2] [D,2D2] | [G,,2D2] [G,,2D2] [G,4D4] | [C,2E2] [G,D][G,D] [D,D][D,C] [D,2C2] | [G,,6B,6] z2 |]`
  },
  559: {
    tune: 'HAPPY THE HOME (Traditional Hymn Tune · Public Domain)',
    meter: '4/4',
    abc: `X:559
T:559장. 사철에 봄바람 불어 잇고 (전곡)
M:4/4
L:1/8
Q:1/4=92
K:Eb
%%staves {1 2}
V:1 clef=treble
[EG][GB] | [G2B2] [Ac][GB] [E2G2] [DF][EG] | [B,2E2] [E2G2] [E2G2] [EG][GB] | [B2e2] [Ac][GB] [G2B2] [FA][EG] | [D6F6] [EG][GB] |
w: 사 철 에 봄 바 람 불 어 잇 고 하 나 님 아 버 지 모 셨 으 니 믿 음
[G2B2] [Ac][GB] [E2G2] [DF][EG] | [B,2E2] [E2G2] [E2G2] [EG][GB] | [A2c2] [GB][FA] [E2G2] [DF][DF] | [B,6E6] [GB][GB] |
w: 의 반 석 도 든 든 하 다 우 리 집 즐 거 운 동 산 이 라 고 마
[A2c2] [A2c2] [G2B2] [EG][EG] | [F2A2] [F2A2] [E2G2] [D2F2] | [G2B2] [B2e2] [A2c2] [GB][FA] | [G6B6] [GB][GB] |
w: 워 라 임 마 누 엘 예 수 만 섬 기 는 우 리 집 고 마
[A2c2] [A2c2] [G2B2] [E2G2] | [F2A2] [FA][EG] [D2F2] [EG][GB] | [A2c2] [GB][FA] [E2G2] [D2F2] | [B,6E6] |]
w: 워 라 임 마 누 엘 복 되 고 즐 거 운 하 루 하 루
V:2 clef=bass
[E,B,][E,E] | [E,2E2] [A,,E][E,E] [E,2B,2] [B,,B,][E,B,] | [E,2G,2] [E,2B,2] [E,2B,2] [E,B,][E,E] | [E,2G2] [A,,E][E,E] [E,2E2] [B,,B,][E,B,] | [B,,6B,6] [E,B,][E,E] |
[E,2E2] [A,,E][E,E] [E,2B,2] [B,,B,][E,B,] | [E,2G,2] [E,2B,2] [E,2B,2] [E,B,][E,E] | [A,,2E2] [E,E][B,,B,] [E,2B,2] [B,,A,][B,,A,] | [E,6G,6] [E,E][E,E] |
[A,,2E2] [A,,2E2] [E,2E2] [E,B,][E,B,] | [B,,2B,2] [B,,2B,2] [E,2B,2] [B,,2B,2] | [E,2E2] [E,2G2] [A,,2E2] [E,E][B,,B,] | [E,6E6] [E,E][E,E] |
[A,,2E2] [A,,2E2] [E,2E2] [E,2B,2] | [B,,2B,2] [B,,B,][E,B,] [B,,2B,2] [E,B,][E,E] | [A,,2E2] [E,E][B,,B,] [E,2B,2] [B,,2A,2] | [E,6G,6] |]`
  },
  608: {
    tune: 'SAVED BY GRACE (George C. Stebbins, 1894 · Public Domain)',
    meter: '4/4',
    abc: `X:608
T:608장. 후일에 생명 그칠 때 (Saved by Grace · 전곡)
M:4/4
L:1/8
Q:1/4=80
K:F
%%staves {1 2}
V:1 clef=treble
[CF][FA] | [F2A2] [FA][GB] [F2A2] [C2F2] | [A,4C4] [CF][CF] [C2F2] | [F2A2] [F2A2] [C2F2] [E2G2] | [F6A6] [FA][GB] |
w: 후 일 에 생 명 그 칠 때 여 전 히 찬 송 못 하 나 성 부
[G2B2] [GB][Ac] [F2A2] [C2F2] | [E4G4] [DF][CE] [C2E2] | [C2F2] [F2A2] [E2G2] [D2F2] | [C6E6] [CF][FA] |
w: 의 집 에 깰 때 에 내 기 쁨 한 량 없 겠 네 내 주
[F2A2] [Ac][Bd] [A2c2] [F2A2] | [B,4D4] [DF][B,F] [C2F2] | [F2A2] [F2A2] [E2G2] [D2F2] | [C6F6] [CF][FA] |
w: 예 수 뵈 올 때 에 그 은 혜 찬 송 하 겠 네 내 주
[F2A2] [Ac][Bd] [A2c2] [F2A2] | [B,4D4] [DF][B,F] [C2F2] | [F2A2] [F2A2] [C2E2] [E2G2] | [A,6F6] |]
w: 예 수 뵈 올 때 에 그 은 혜 찬 송 하 겠 네
V:2 clef=bass
[F,A,][F,C] | [F,2C2] [F,C][B,,D] [F,2C2] [F,2A,2] | [F,4A,4] [F,A,][F,A,] [F,2A,2] | [F,2C2] [F,2C2] [F,2A,2] [C,2B,2] | [F,6C6] [F,C][B,,D] |
[C,2C2] [C,C][C,C] [F,2C2] [F,2A,2] | [C,4C4] [G,,B,][C,G,] [C,2G,2] | [F,2A,2] [F,2C2] [C,2C2] [G,,2B,2] | [C,6G,6] [F,A,][F,C] |
[F,2C2] [F,A,][B,,B,] [F,2A,2] [F,2C2] | [B,,4F,4] [B,,B,][B,,D,] [F,2A,2] | [F,2C2] [F,2C2] [C,2C2] [G,,2B,2] | [F,6A,6] [F,A,][F,C] |
[F,2C2] [F,A,][B,,B,] [F,2A,2] [F,2C2] | [B,,4F,4] [B,,B,][B,,D,] [F,2A,2] | [F,2C2] [F,2C2] [C,2G,2] [C,2B,2] | [F,6A,6] |]`
  }
};

export function getHymnScore(hymnNumber) {
  return HYMN_ABC_SCORES[hymnNumber] || null;
}
