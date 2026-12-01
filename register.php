<?php
header("Content-Type: application/json");

require "db.php";

$data = json_decode(file_get_contents("php://input"), true);

$username = trim($data["username"] ?? "");
$password = $data["password"] ?? "";

if ($username === "" || $password === "") {
    echo json_encode(["success" => false, "message" => "Missing fields"]);
    exit;
}

$hashedPassword = password_hash($password, PASSWORD_DEFAULT);

try {
    $stmt = $conn->prepare(
        "INSERT INTO users (username, password) VALUES (?, ?)"
    );

    $stmt->execute([$username, $hashedPassword]);

    echo json_encode(["success" => true, "message" => "Registered successfully"]);

} catch (PDOException $e) {
    if ($e->getCode() == 23000) {
        echo json_encode(["success" => false, "message" => "Username already exists"]);
    } else {
        http_response_code(500);
        echo json_encode(["success" => false, "message" => "Database error"]);
    }
}
?>