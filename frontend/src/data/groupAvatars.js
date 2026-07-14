const AVATAR_BASE_PATH = "/figma-assets/qq-avatar-pack";

const QQ_AVATAR_FILES = [
  "01_kawaii_orange_cat.png",
  "02_soft_white_cat.png",
  "03_cool_gray_cat.png",
  "04_pixel_orange_cat.png",
  "05_cyber_robot_blue.png",
  "06_neon_robot_pink.png",
  "07_anime_girl_pastel.png",
  "08_anime_boy_headphones_style.png",
  "09_glasses_anime_avatar.png",
  "10_pink_rabbit_ears.png",
  "11_round_panda.png",
  "12_shiba_dog.png",
  "13_sleepy_fox.png",
  "14_tiny_penguin.png",
  "15_yellow_duck.png",
  "16_gradient_letter_q.png",
  "17_vaporwave_star.png",
  "18_soft_abstract_rings.png",
  "19_pixel_slime.png",
  "20_pixel_bot.png",
  "21_game_controller.png",
  "22_music_headphone_face.png",
  "23_scholar_ai_glasses.png",
  "24_guofeng_fan.png",
  "25_cloud_rain.png",
  "26_cute_little_devil.png",
  "27_little_dinosaur.png",
  "28_soft_jellyfish.png",
  "29_monochrome_grumpy_cat.png",
  "30_coffee_brown_cat.png",
];

const GROUP_SENDER_ORDERS = {
  "group-contest": [
    "代码敲不队-小陈",
    "AI去哪啊-阿琳",
    "深藏blue-小周",
    "你说的都对队-阿凯",
    "PPT做到崩溃-小赵",
    "重在参与-小王",
    "摸鱼大队-老方",
    "随便叫什么都行队-小李",
    "大赛官助",
    "还有谁没组队-大刘",
    "凌晨三点改bug-老陈",
  ],
  "group-intern": [
    "M1st",
    "小鱼干",
    "阿鲸",
    "披萨饼",
    "Kai",
    "今天吃什么",
    "等等等",
  ],
  "group-close": ["小糖", "小果", "米米", "豆豆", "泡泡"],
  "group-hobby": ["栗子", "云海", "山风", "松果", "野餐垫", "北坡", "背包客老张"],
  "group-game": [
    "小北",
    "Kai",
    "刀妹今天削弱了吗",
    "三十块",
    "F.I.L.O",
    "泡面",
    "上单别送",
    "Kickname",
  ],
};

const GROUP_AVATAR_OFFSETS = {
  "group-contest": 0,
  "group-intern": 11,
  "group-close": 18,
  "group-hobby": 23,
  "group-game": 4,
};

function avatarPath(index) {
  return `${AVATAR_BASE_PATH}/${QQ_AVATAR_FILES[index % QQ_AVATAR_FILES.length]}`;
}

function makeGroupAvatarMap(groupId, senders) {
  const offset = GROUP_AVATAR_OFFSETS[groupId] ?? 0;
  return Object.fromEntries(
    senders.map((sender, index) => [sender, avatarPath(offset + index)]),
  );
}

const GROUP_AVATAR_MAPS = Object.fromEntries(
  Object.entries(GROUP_SENDER_ORDERS).map(([groupId, senders]) => [
    groupId,
    makeGroupAvatarMap(groupId, senders),
  ]),
);

function stableAvatarIndex(groupId, sender) {
  const key = `${groupId}:${sender}`;
  let hash = 0;

  for (let index = 0; index < key.length; index += 1) {
    hash = (hash * 31 + key.charCodeAt(index)) % QQ_AVATAR_FILES.length;
  }

  return hash;
}

export function getGroupSenderAvatar(groupId, sender, fallbackAvatar) {
  if (!sender || sender === "我") return fallbackAvatar;

  return (
    GROUP_AVATAR_MAPS[groupId]?.[sender] ??
    avatarPath(stableAvatarIndex(groupId, sender))
  );
}
