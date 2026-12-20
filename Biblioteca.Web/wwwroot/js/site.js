document.addEventListener("DOMContentLoaded", function () {
    const alerts = document.querySelectorAll(".crud-alert:not(.crud-validation-summary)");

    if (!alerts.length) {
        return;
    }

    const container = document.createElement("div");
    container.className = "toast-alert-container";
    container.setAttribute("aria-live", "polite");
    container.setAttribute("aria-atomic", "true");
    document.body.appendChild(container);

    alerts.forEach(function (alert) {
        container.appendChild(alert);

        setTimeout(function () {
            alert.classList.add("toast-alert-hide");

            setTimeout(function () {
                alert.remove();

                if (!container.children.length) {
                    container.remove();
                }
            }, 350);
        }, 4000);
    });
});
