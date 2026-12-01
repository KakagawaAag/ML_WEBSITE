<?php
session_start();

if (!isset($_SESSION["user_id"])) {
    header("Location: index.html");
    exit;
}

$username = htmlspecialchars($_SESSION["username"], ENT_QUOTES, "UTF-8");
?>

<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Dashboard</title>
</head>
<body>

    <h1>Dashboard</h1>

    <p>Welcome, <?php echo $username; ?>!</p>

    <h2>Navigation</h2>

    <ul>
        <li><a href="dashboard.php">Home</a></li>
        <li><a href="#">Profile</a></li>
        <li><a href="#">Settings</a></li>
    </ul>

    <h2>Account Information</h2>

    <p>You are currently logged in.</p>

    <form action="logout.php" method="post">
        <button type="submit">Logout</button>
    </form>

</body>
</html>