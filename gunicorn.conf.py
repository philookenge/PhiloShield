workers = 1
preload_app = False


def post_worker_init(worker):
    from app import start_background_tasks

    start_background_tasks()

    worker.log.info(
        "PhiloShield background tasks started."
    )