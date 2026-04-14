const chalk = require("chalk");
const express = require("express");
const path = require("path");
const morgan = require("morgan");
const mongoose = require("mongoose");
const session = require("express-session");
const bcrypt = require("bcrypt");
const Feed = require("./models/feed");
const User = require("./models/user");

const app = express();
const PORT = process.env.PORT || 3000;
const MONGODB_URI = process.env.MONGODB_URI || "mongodb://localhost:27017/my_first_db";
const isProduction = process.env.NODE_ENV === "production";

app.set("view engine", "ejs");
app.set("views", path.join(__dirname, "views"));
app.set("trust proxy", 1);

app.use(express.urlencoded({ extended: true }));
app.use(express.json());
app.use(
  session({
    secret: process.env.SESSION_SECRET || "mySecretKey",
    resave: false,
    saveUninitialized: false,
    cookie: {
      maxAge: 1000 * 60 * 30,
      secure: isProduction,
      httpOnly: true,
    },
  })
);
app.use(morgan("common"));
app.use("/css", express.static(path.join(__dirname, "public", "css")));
app.use("/js", express.static(path.join(__dirname, "public", "js")));

function setFlash(req, type, message) {
  req.session.flash = { type, message };
}

function requireAuth(req, res, next) {
  if (!req.session.username) {
    setFlash(req, "warning", "Please log in to continue.");
    return res.redirect("/");
  }

  next();
}

function normalizeText(value) {
  return typeof value === "string" ? value.trim() : "";
}

function validateLength(value, min, max) {
  return value.length >= min && value.length <= max;
}

app.use((req, res, next) => {
  res.locals.username = req.session.username || null;
  res.locals.flash = req.session.flash || null;
  delete req.session.flash;
  next();
});

mongoose
  .connect(MONGODB_URI)
  .then(() =>
    console.log(chalk.bgHex("#b2ebf2").black.bold(" MongoDB Connected "))
  )
  .catch((error) => {
    console.error("Error connecting to MongoDB:", error);
  });

app.get("/health", (req, res) => {
  res.status(200).json({ status: "ok" });
});

app.get("/", async (req, res) => {
  let stats = null;

  try {
    const [totalUsers, totalPosts] = await Promise.all([
      User.countDocuments(),
      Feed.countDocuments(),
    ]);

    stats = { totalUsers, totalPosts };
  } catch (error) {
    console.error("Error loading homepage stats:", error);
  }

  res.render("index", { stats });
});

app.get("/write", requireAuth, (req, res) => {
  res.render("write");
});

app.get("/posts", requireAuth, async (req, res) => {
  try {
    const user = await User.findOne({ username: req.session.username });

    if (!user) {
      req.session.destroy(() => {});
      return res.redirect("/");
    }

    const feeds = await Feed.find({
      author: { $in: [...user.friends, user.username] },
    }).sort({ createdAt: -1 });

    const posts = feeds.map((feed) => ({
      ...feed.toObject(),
      isLiked: feed.likes.includes(req.session.username),
      commentsCount: feed.comments.length,
      canDelete: feed.author === req.session.username,
    }));

    res.render("posts", { posts });
  } catch (error) {
    console.error("Error loading posts", error);
    res.status(500).send("Error loading posts");
  }
});

app.get("/profile", requireAuth, async (req, res) => {
  try {
    const [user, userPosts] = await Promise.all([
      User.findOne({ username: req.session.username }),
      Feed.find({ author: req.session.username }).sort({ createdAt: -1 }).limit(5),
    ]);

    if (!user) {
      req.session.destroy(() => {});
      return res.redirect("/");
    }

    const stats = await Feed.aggregate([
      { $match: { author: req.session.username } },
      {
        $group: {
          _id: null,
          totalPosts: { $sum: 1 },
          totalLikesReceived: { $sum: { $size: "$likes" } },
          totalCommentsReceived: { $sum: { $size: "$comments" } },
        },
      },
    ]);

    const summary = stats[0] || {
      totalPosts: 0,
      totalLikesReceived: 0,
      totalCommentsReceived: 0,
    };

    res.render("profile", {
      profile: user,
      recentPosts: userPosts,
      summary: {
        ...summary,
        totalFriends: user.friends.length,
      },
    });
  } catch (error) {
    console.error("Error loading profile:", error);
    res.status(500).send("Error loading profile");
  }
});

app.post("/login", async (req, res) => {
  const username = normalizeText(req.body.username);
  const password = req.body.password || "";

  try {
    const user = await User.findOne({ username });

    if (!user || !(await bcrypt.compare(password, user.password))) {
      setFlash(req, "danger", "Invalid username or password.");
      return res.redirect("/");
    }

    req.session.username = user.username;
    setFlash(req, "success", `Welcome back, ${user.name}!`);
    res.redirect("/posts");
  } catch (err) {
    console.error("Error during login:", err);
    res.status(500).send("Error during login");
  }
});

app.get("/logout", (req, res) => {
  req.session.destroy((err) => {
    if (err) {
      return res.send("Error logging out");
    }

    res.clearCookie("connect.sid");
    res.redirect("/");
  });
});

app.post("/write", requireAuth, async (req, res) => {
  const content = normalizeText(req.body.content);

  if (!validateLength(content, 1, 280)) {
    setFlash(req, "danger", "Posts must be between 1 and 280 characters.");
    return res.redirect("/write");
  }

  const newFeed = new Feed({
    content,
    author: req.session.username,
  });

  await newFeed
    .save()
    .then(() => {
      setFlash(req, "success", "Your post is live.");
      res.redirect("/posts");
    })
    .catch((err) => {
      console.error("Error saving feed:", err);
      res.status(500).send("Error saving feed");
    });
});

app.post("/posts/:uuid/delete", requireAuth, async (req, res) => {
  try {
    const deletedPost = await Feed.findOneAndDelete({
      uuid: req.params.uuid,
      author: req.session.username,
    });

    if (!deletedPost) {
      setFlash(req, "danger", "Post not found or you cannot delete it.");
      return res.redirect("/posts");
    }

    setFlash(req, "success", "Post deleted successfully.");
    res.redirect("/posts");
  } catch (error) {
    console.error("Error deleting post:", error);
    res.status(500).send("Error deleting post");
  }
});

app.get("/register", (req, res) => {
  res.render("register");
});

app.post("/register", async (req, res) => {
  const username = normalizeText(req.body.username);
  const password = req.body.password || "";
  const name = normalizeText(req.body.name);

  if (!validateLength(username, 3, 20)) {
    setFlash(req, "danger", "Username must be between 3 and 20 characters.");
    return res.redirect("/register");
  }

  if (!validateLength(name, 2, 40)) {
    setFlash(req, "danger", "Name must be between 2 and 40 characters.");
    return res.redirect("/register");
  }

  if (!validateLength(password, 6, 50)) {
    setFlash(req, "danger", "Password must be between 6 and 50 characters.");
    return res.redirect("/register");
  }

  try {
    const existingUser = await User.findOne({ username });
    if (existingUser) {
      setFlash(req, "danger", "Username already exists.");
      return res.redirect("/register");
    }

    const newUser = new User({ username, password, name });
    await newUser.save();
    setFlash(req, "success", "Account created. You can log in now.");
    res.redirect("/");
  } catch (err) {
    console.error("Error during registration:", err);
    res.status(500).send("Error during registration");
  }
});

app.get("/friends/list", requireAuth, async (req, res) => {
  try {
    const user = await User.findOne({ username: req.session.username });

    res.render("friends", { friends: user ? user.friends : [], findedfriends: [] });
  } catch (err) {
    console.error("Error fetching friends list:", err);
    res.status(500).send("Error fetching friends list");
  }
});

app.post("/friends/search", requireAuth, async (req, res) => {
  const friendUsername = normalizeText(req.body.friendUsername);

  try {
    const user = await User.findOne({ username: req.session.username });

    const findedfriends = friendUsername
      ? await User.find({
          $and: [
            { username: { $regex: friendUsername, $options: "i" } },
            { username: { $nin: [...user.friends, user.username] } },
          ],
        }).limit(10)
      : [];

    res.render("friends", { friends: user.friends, findedfriends });
  } catch (err) {
    console.error("Error searching for friends:", err);
    res.status(500).send("Error searching for friends");
  }
});

app.post("/friends/add", requireAuth, async (req, res) => {
  const friendUsername = normalizeText(req.body.friendUsername);

  try {
    const user = await User.findOne({ username: req.session.username });
    const friend = await User.findOne({ username: friendUsername });

    if (!friend) {
      setFlash(req, "danger", "User not found.");
      return res.redirect("/friends/list");
    }

    if (user.friends.includes(friend.username)) {
      setFlash(req, "warning", "That user is already in your friends list.");
      return res.redirect("/friends/list");
    }

    user.friends.push(friend.username);
    await user.save();

    setFlash(req, "success", `${friend.username} was added to your friends list.`);
    res.redirect("/friends/list");
  } catch (err) {
    console.error("Error adding friend:", err);
    res.status(500).send("Error adding friend");
  }
});

app.post("/friends/remove", requireAuth, async (req, res) => {
  const friendUsername = normalizeText(req.body.friendUsername);

  try {
    const user = await User.findOne({ username: req.session.username });

    user.friends = user.friends.filter((friend) => friend !== friendUsername);
    await user.save();

    setFlash(req, "success", `${friendUsername} was removed from your friends list.`);
    res.redirect("/friends/list");
  } catch (error) {
    console.error("Error removing friend:", error);
    res.status(500).send("Error removing friend");
  }
});

app.post("/posts/:uuid/like", requireAuth, async (req, res) => {
  try {
    const feed = await Feed.findOne({ uuid: req.params.uuid });

    if (!feed) {
      return res.status(404).send("Feed not found");
    }

    const username = req.session.username;

    if (feed.likes.includes(username)) {
      feed.likes = feed.likes.filter((user) => user !== username);
    } else {
      feed.likes.push(username);
    }

    await feed.save();
    res.json({
      likesCount: feed.likes.length,
      isLiked: feed.likes.includes(username),
    });
  } catch (err) {
    console.error("Error toggling like:", err);
    res.status(500).send("Error toggling like");
  }
});

app.post("/posts/:uuid/comment", requireAuth, async (req, res) => {
  const text = normalizeText(req.body.text);

  if (!validateLength(text, 1, 180)) {
    return res.status(400).json({
      message: "Comments must be between 1 and 180 characters.",
    });
  }

  try {
    const feed = await Feed.findOne({ uuid: req.params.uuid });

    if (!feed) {
      return res.status(404).send("Feed not found");
    }

    feed.comments.push({
      username: req.session.username,
      text,
    });

    await feed.save();

    res.json({ comments: feed.comments, username: req.session.username });
  } catch (err) {
    console.error("Error adding comment:", err);
    res.status(500).send("Error adding comment");
  }
});

app.delete("/posts/:uuid/comment/:commentId", requireAuth, async (req, res) => {
  try {
    const feed = await Feed.findOne({ uuid: req.params.uuid });

    if (!feed) {
      return res.status(404).send("Feed not found");
    }

    const targetComment = feed.comments.find(
      (comment) => comment._id.toString() === req.params.commentId
    );

    if (!targetComment || targetComment.username !== req.session.username) {
      return res.status(403).send("You cannot delete this comment");
    }

    feed.comments = feed.comments.filter(
      (comment) => comment._id.toString() !== req.params.commentId
    );

    await feed.save();

    res.json({ comments: feed.comments, username: req.session.username });
  } catch (err) {
    console.error("Error deleting comment:", err);
    res.status(500).send("Error deleting comment");
  }
});

app.listen(PORT, () => {
  console.log(chalk.bgHex("#ff69b4").white.bold(" EXPRESS SERVER STARTED "));
  console.log(chalk.green("Running at: ") + chalk.cyan(`http://localhost:${PORT}`));
  console.log(chalk.gray("Press Ctrl+C to stop the server."));
});
